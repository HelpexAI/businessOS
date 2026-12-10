import { NextResponse } from "next/server";
import { z } from "zod";
import { withWorkspaceApi } from "@/lib/api/workspaceRoute";
import {
  appendLedgerTransaction,
  generateDocCode,
  upsertDailyMetric,
} from "@/lib/ledger/ledgerService";

const createPlanSchema = z.object({
  action: z.literal("CREATE_PLAN"),
  partyId: z.string().uuid(),
  deviceSerialId: z.string().uuid().optional().or(z.literal("")),
  customerCnic: z.string().trim().min(5, "Customer CNIC is required."),
  principalAmount: z.coerce.number().positive(),
  downPayment: z.coerce.number().min(0).default(0),
  markupAmount: z.coerce.number().min(0).default(0),
  tenureMonths: z.coerce.number().int().min(1).max(60),
  guarantorName: z.string().trim().optional(),
  guarantorPhone: z.string().trim().optional(),
});

const payInstallmentSchema = z.object({
  action: z.literal("RECORD_PAYMENT"),
  planId: z.string().uuid(),
  amountPkr: z.coerce.number().positive(),
  account: z.enum(["CASH", "RAAST_BANK", "EASYPAISA_JAZZCASH"]).default("CASH"),
});

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ workspaceId: string }> }
) {
  const { workspaceId } = await params;
  return withWorkspaceApi(workspaceId, "installments", async ({ workspace, db }) => {
    const [plans, parties] = await Promise.all([
      db.installmentPlan.findMany({
        where: { businessId: workspace.id },
        orderBy: { createdAt: "desc" },
      }),
      db.party.findMany({
        where: { businessId: workspace.id },
        select: { id: true, name: true, phone: true },
      }),
    ]);

    const partyMap = new Map(parties.map((p) => [p.id, p]));

    return NextResponse.json({
      plans: plans.map((p) => {
        const customer = partyMap.get(p.partyId);
        return {
          id: p.id,
          planNo: p.planNo,
          customerName: customer?.name ?? "Customer",
          customerPhone: customer?.phone ?? null,
          customerCnic: p.customerCnic,
          totalPayable: Number(p.totalPayable),
          paidAmount: Number(p.paidAmount),
          remainingBalance: Math.max(0, Number(p.totalPayable) - Number(p.paidAmount)),
          monthlyInstallment: Number(p.monthlyInstallment),
          tenureMonths: p.tenureMonths,
          nextDueDate: p.nextDueDate ? p.nextDueDate.toISOString() : null,
          status: p.status,
        };
      }),
    });
  });
}

export async function POST(
  req: Request,
  { params }: { params: Promise<{ workspaceId: string }> }
) {
  const { workspaceId } = await params;
  return withWorkspaceApi(workspaceId, "installments", async ({ workspace, db }) => {
    const body = await req.json();

    if (body.action === "RECORD_PAYMENT") {
      const parsed = payInstallmentSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json({ error: "Invalid installment payment." }, { status: 400 });
      }
      const d = parsed.data;

      await db.$transaction(async (tx) => {
        const plan = await tx.installmentPlan.findFirst({
          where: { id: d.planId, businessId: workspace.id },
        });
        if (!plan) throw new Error("Installment plan not found.");

        const party = await tx.party.findFirst({
          where: { id: plan.partyId, businessId: workspace.id },
          select: { name: true },
        });

        const nextPaid = Math.min(
          Number(plan.totalPayable),
          Number(plan.paidAmount) + d.amountPkr
        );
        const completed = nextPaid >= Number(plan.totalPayable);
        const nextDue = completed
          ? null
          : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

        await tx.installmentPlan.update({
          where: { id: plan.id },
          data: {
            paidAmount: nextPaid,
            status: completed ? "COMPLETED" : "ACTIVE",
            nextDueDate: nextDue,
          },
        });

        const now = new Date();
        await appendLedgerTransaction(tx, {
          businessId: workspace.id,
          partyId: plan.partyId,
          partyName: party?.name ?? "Installment Customer",
          direction: "IN",
          source: "RENT_INSTALLMENT",
          account: d.account,
          amountPkr: d.amountPkr,
          referenceCode: plan.planNo,
          referenceId: plan.id,
          description: `EMI Collection (${plan.planNo})`,
          occurredAt: now,
        });

        await upsertDailyMetric(tx, workspace.id, now, {
          moneyInPkr: d.amountPkr,
          udhaarCollectedPkr: d.amountPkr,
        });
      });

      return NextResponse.json({ ok: true });
    }

    const parsed = createPlanSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed.", fieldErrors: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const totalPayable = d.principalAmount + d.markupAmount;
    const financed = Math.max(0, totalPayable - d.downPayment);
    const monthlyInstallment = financed / d.tenureMonths;
    const planNo = generateDocCode("EMI");

    const plan = await db.$transaction(async (tx) => {
      const party = await tx.party.findFirst({
        where: { id: d.partyId, businessId: workspace.id },
      });
      if (!party) throw new Error("Customer not found.");

      if (d.deviceSerialId) {
        await tx.deviceSerial.updateMany({
          where: { id: d.deviceSerialId, businessId: workspace.id },
          data: { status: "ON_INSTALLMENT" },
        });
      }

      const created = await tx.installmentPlan.create({
        data: {
          businessId: workspace.id,
          partyId: party.id,
          deviceSerialId: d.deviceSerialId || null,
          planNo,
          customerCnic: d.customerCnic,
          principalAmount: d.principalAmount,
          downPayment: d.downPayment,
          markupAmount: d.markupAmount,
          totalPayable,
          paidAmount: d.downPayment,
          tenureMonths: d.tenureMonths,
          monthlyInstallment,
          nextDueDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
          guarantorName: d.guarantorName || null,
          guarantorPhone: d.guarantorPhone || null,
          status: "ACTIVE",
        },
      });

      if (d.downPayment > 0) {
        const now = new Date();
        await appendLedgerTransaction(tx, {
          businessId: workspace.id,
          partyId: party.id,
          partyName: party.name,
          direction: "IN",
          source: "RENT_INSTALLMENT",
          account: "CASH",
          amountPkr: d.downPayment,
          referenceCode: planNo,
          referenceId: created.id,
          description: `Installment Down Payment (${planNo})`,
          occurredAt: now,
        });
        await upsertDailyMetric(tx, workspace.id, now, {
          salesCount: 1,
          grossSalesPkr: totalPayable,
          moneyInPkr: d.downPayment,
        });
      }

      return created;
    });

    return NextResponse.json({ id: plan.id }, { status: 201 });
  });
}
