import { NextResponse } from "next/server";
import { z } from "zod";
import { withWorkspaceApi } from "@/lib/api/workspaceRoute";
import {
  appendLedgerTransaction,
  generateDocCode,
  upsertDailyMetric,
} from "@/lib/ledger/ledgerService";

const createScheduleSchema = z.object({
  action: z.literal("CREATE_SCHEDULE"),
  propertyUnitId: z.string().uuid(),
  partyId: z.string().uuid(),
  totalPrice: z.coerce.number().positive(),
  bookingDownPay: z.coerce.number().min(0).default(0),
  installmentAmount: z.coerce.number().positive(),
  frequency: z.enum(["MONTHLY", "QUARTERLY"]).default("MONTHLY"),
  nextDueDate: z.string().optional(),
});

const payScheduleSchema = z.object({
  action: z.literal("RECORD_PAYMENT"),
  scheduleId: z.string().uuid(),
  amountPkr: z.coerce.number().positive(),
  account: z.enum(["CASH", "RAAST_BANK", "EASYPAISA_JAZZCASH"]).default("RAAST_BANK"),
});

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ workspaceId: string }> }
) {
  const { workspaceId } = await params;
  return withWorkspaceApi(
    workspaceId,
    "property-installments",
    async ({ workspace, db }) => {
      const [schedules, units, parties] = await Promise.all([
        db.propertyInstallment.findMany({
          where: { businessId: workspace.id },
          orderBy: { createdAt: "desc" },
        }),
        db.propertyUnit.findMany({
          where: { businessId: workspace.id },
          select: { id: true, projectName: true, unitCode: true },
        }),
        db.party.findMany({
          where: { businessId: workspace.id },
          select: { id: true, name: true },
        }),
      ]);

      const unitMap = new Map(units.map((u) => [u.id, `${u.projectName} - ${u.unitCode}`]));
      const partyMap = new Map(parties.map((p) => [p.id, p.name]));

      return NextResponse.json({
        schedules: schedules.map((s) => ({
          id: s.id,
          scheduleNo: s.scheduleNo,
          unitLabel: unitMap.get(s.propertyUnitId) ?? "Plot / Unit",
          buyerName: partyMap.get(s.partyId) ?? "Buyer",
          totalPrice: Number(s.totalPrice),
          paidAmount: Number(s.paidAmount),
          balance: Math.max(0, Number(s.totalPrice) - Number(s.paidAmount)),
          installmentAmount: Number(s.installmentAmount),
          frequency: s.frequency,
          nextDueDate: s.nextDueDate ? s.nextDueDate.toISOString() : null,
          status: s.status,
        })),
      });
    }
  );
}

export async function POST(
  req: Request,
  { params }: { params: Promise<{ workspaceId: string }> }
) {
  const { workspaceId } = await params;
  return withWorkspaceApi(
    workspaceId,
    "property-installments",
    async ({ workspace, db }) => {
      const body = await req.json();

      if (body.action === "RECORD_PAYMENT") {
        const parsed = payScheduleSchema.safeParse(body);
        if (!parsed.success) {
          return NextResponse.json({ error: "Invalid payment payload." }, { status: 400 });
        }
        const d = parsed.data;
        await db.$transaction(async (tx) => {
          const s = await tx.propertyInstallment.findFirst({
            where: { id: d.scheduleId, businessId: workspace.id },
          });
          if (!s) throw new Error("Installment file not found.");

          const party = await tx.party.findFirst({
            where: { id: s.partyId, businessId: workspace.id },
            select: { name: true },
          });

          const nextPaid = Math.min(Number(s.totalPrice), Number(s.paidAmount) + d.amountPkr);
          const completed = nextPaid >= Number(s.totalPrice);
          const days = s.frequency === "QUARTERLY" ? 90 : 30;

          await tx.propertyInstallment.update({
            where: { id: s.id },
            data: {
              paidAmount: nextPaid,
              status: completed ? "COMPLETED" : "ACTIVE",
              nextDueDate: completed ? null : new Date(Date.now() + days * 24 * 60 * 60 * 1000),
            },
          });

          const now = new Date();
          await appendLedgerTransaction(tx, {
            businessId: workspace.id,
            partyId: s.partyId,
            partyName: party?.name ?? "Plot Buyer",
            direction: "IN",
            source: "RENT_INSTALLMENT",
            account: d.account,
            amountPkr: d.amountPkr,
            referenceCode: s.scheduleNo,
            referenceId: s.id,
            description: `Plot/Unit Installment (${s.scheduleNo})`,
            occurredAt: now,
          });
          await upsertDailyMetric(tx, workspace.id, now, {
            moneyInPkr: d.amountPkr,
            udhaarCollectedPkr: d.amountPkr,
          });
        });

        return NextResponse.json({ ok: true });
      }

      const parsed = createScheduleSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json({ error: "Invalid installment schedule." }, { status: 400 });
      }
      const d = parsed.data;
      const scheduleNo = generateDocCode("FILE");

      const created = await db.$transaction(async (tx) => {
        const party = await tx.party.findFirst({
          where: { id: d.partyId, businessId: workspace.id },
        });
        if (!party) throw new Error("Buyer not found.");

        await tx.propertyUnit.updateMany({
          where: { id: d.propertyUnitId, businessId: workspace.id },
          data: { occupancyStatus: "SOLD_INSTALLMENT", tenantPartyId: party.id },
        });

        const sched = await tx.propertyInstallment.create({
          data: {
            businessId: workspace.id,
            propertyUnitId: d.propertyUnitId,
            partyId: party.id,
            scheduleNo,
            totalPrice: d.totalPrice,
            bookingDownPay: d.bookingDownPay,
            paidAmount: d.bookingDownPay,
            installmentAmount: d.installmentAmount,
            frequency: d.frequency,
            nextDueDate: d.nextDueDate
              ? new Date(d.nextDueDate)
              : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
            status: "ACTIVE",
          },
        });

        if (d.bookingDownPay > 0) {
          const now = new Date();
          await appendLedgerTransaction(tx, {
            businessId: workspace.id,
            partyId: party.id,
            partyName: party.name,
            direction: "IN",
            source: "RENT_INSTALLMENT",
            account: "RAAST_BANK",
            amountPkr: d.bookingDownPay,
            referenceCode: scheduleNo,
            referenceId: sched.id,
            description: `Booking / Down Payment (${scheduleNo})`,
            occurredAt: now,
          });
          await upsertDailyMetric(tx, workspace.id, now, {
            salesCount: 1,
            grossSalesPkr: d.totalPrice,
            moneyInPkr: d.bookingDownPay,
          });
        }

        return sched;
      });

      return NextResponse.json({ id: created.id }, { status: 201 });
    }
  );
}
