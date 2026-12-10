import { NextResponse } from "next/server";
import { z } from "zod";
import { withWorkspaceApi } from "@/lib/api/workspaceRoute";
import {
  appendLedgerTransaction,
  generateDocCode,
  upsertDailyMetric,
} from "@/lib/ledger/ledgerService";

const createBillSchema = z.object({
  action: z.literal("CREATE_BILL"),
  propertyUnitId: z.string().uuid(),
  partyId: z.string().uuid().optional().or(z.literal("")),
  billingMonth: z.string().regex(/^\d{4}-\d{2}$/, "Use YYYY-MM format."),
  rentAmount: z.coerce.number().min(0),
  electricityPrev: z.coerce.number().min(0).default(0),
  electricityCurr: z.coerce.number().min(0).default(0),
  electricityAmount: z.coerce.number().min(0).default(0),
  gasAmount: z.coerce.number().min(0).default(0),
  waterMaintenance: z.coerce.number().min(0).default(0),
});

const collectRentSchema = z.object({
  action: z.literal("COLLECT_RENT"),
  billId: z.string().uuid(),
  amountPkr: z.coerce.number().positive(),
  account: z.enum(["CASH", "RAAST_BANK", "EASYPAISA_JAZZCASH"]).default("CASH"),
});

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ workspaceId: string }> }
) {
  const { workspaceId } = await params;
  return withWorkspaceApi(workspaceId, "rent-meters", async ({ workspace, db }) => {
    const [bills, units, parties] = await Promise.all([
      db.rentMeterBill.findMany({
        where: { businessId: workspace.id },
        orderBy: [{ billingMonth: "desc" }, { createdAt: "desc" }],
      }),
      db.propertyUnit.findMany({
        where: { businessId: workspace.id },
        select: { id: true, projectName: true, unitCode: true },
      }),
      db.party.findMany({
        where: { businessId: workspace.id },
        select: { id: true, name: true, phone: true },
      }),
    ]);

    const unitMap = new Map(units.map((u) => [u.id, `${u.projectName} - ${u.unitCode}`]));
    const partyMap = new Map(parties.map((p) => [p.id, p]));

    return NextResponse.json({
      bills: bills.map((b) => {
        const tenant = b.partyId ? partyMap.get(b.partyId) : undefined;
        return {
          id: b.id,
          propertyUnitId: b.propertyUnitId,
          unitLabel: unitMap.get(b.propertyUnitId) ?? "Unit",
          tenantName: tenant?.name ?? "Tenant",
          tenantPhone: tenant?.phone ?? null,
          billingMonth: b.billingMonth,
          rentAmount: Number(b.rentAmount),
          electricityPrev: Number(b.electricityPrev),
          electricityCurr: Number(b.electricityCurr),
          electricityUnits: Math.max(
            0,
            Number(b.electricityCurr) - Number(b.electricityPrev)
          ),
          electricityAmount: Number(b.electricityAmount),
          gasAmount: Number(b.gasAmount),
          waterMaintenance: Number(b.waterMaintenance),
          totalAmount: Number(b.totalAmount),
          paidAmount: Number(b.paidAmount),
          status: b.status,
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
  return withWorkspaceApi(workspaceId, "rent-meters", async ({ workspace, db }) => {
    const body = await req.json();

    if (body.action === "COLLECT_RENT") {
      const parsed = collectRentSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json({ error: "Invalid payment payload." }, { status: 400 });
      }
      const d = parsed.data;

      await db.$transaction(async (tx) => {
        const bill = await tx.rentMeterBill.findFirst({
          where: { id: d.billId, businessId: workspace.id },
        });
        if (!bill) throw new Error("Rent bill not found.");

        const nextPaid = Math.min(Number(bill.totalAmount), Number(bill.paidAmount) + d.amountPkr);
        const status = nextPaid >= Number(bill.totalAmount) ? "PAID" : "PARTIAL";

        await tx.rentMeterBill.update({
          where: { id: bill.id },
          data: { paidAmount: nextPaid, status },
        });

        const now = new Date();
        await appendLedgerTransaction(tx, {
          businessId: workspace.id,
          partyId: bill.partyId,
          partyName: `Rent (${bill.billingMonth})`,
          direction: "IN",
          source: "RENT_INSTALLMENT",
          account: d.account,
          amountPkr: d.amountPkr,
          referenceCode: generateDocCode("RNT"),
          referenceId: bill.id,
          description: `Rent & Meter Bill ${bill.billingMonth}`,
          occurredAt: now,
        });

        await upsertDailyMetric(tx, workspace.id, now, {
          grossSalesPkr: d.amountPkr,
          moneyInPkr: d.amountPkr,
        });
      });

      return NextResponse.json({ ok: true });
    }

    const parsed = createBillSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid rent bill fields." }, { status: 400 });
    }

    const d = parsed.data;
    const totalAmount =
      d.rentAmount + d.electricityAmount + d.gasAmount + d.waterMaintenance;

    const bill = await db.rentMeterBill.create({
      data: {
        businessId: workspace.id,
        propertyUnitId: d.propertyUnitId,
        partyId: d.partyId || null,
        billingMonth: d.billingMonth,
        rentAmount: d.rentAmount,
        electricityPrev: d.electricityPrev,
        electricityCurr: d.electricityCurr,
        electricityAmount: d.electricityAmount,
        gasAmount: d.gasAmount,
        waterMaintenance: d.waterMaintenance,
        totalAmount,
        paidAmount: 0,
        status: "UNPAID",
      },
    });

    return NextResponse.json({ id: bill.id }, { status: 201 });
  });
}
