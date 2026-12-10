import { NextResponse } from "next/server";
import { z } from "zod";
import { withWorkspaceApi } from "@/lib/api/workspaceRoute";
import {
  appendLedgerTransaction,
  generateDocCode,
  upsertDailyMetric,
} from "@/lib/ledger/ledgerService";

const createCommissionSchema = z.object({
  action: z.literal("CREATE_COMMISSION"),
  propertyUnitId: z.string().uuid().optional().or(z.literal("")),
  agentName: z.string().trim().min(1),
  agentPhone: z.string().trim().optional(),
  dealValue: z.coerce.number().positive(),
  commissionRate: z.coerce.number().min(0).max(100),
});

const payCommissionSchema = z.object({
  action: z.literal("PAY_COMMISSION"),
  commissionId: z.string().uuid(),
  amountPkr: z.coerce.number().positive(),
  account: z.enum(["CASH", "RAAST_BANK", "EASYPAISA_JAZZCASH"]).default("RAAST_BANK"),
});

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ workspaceId: string }> }
) {
  const { workspaceId } = await params;
  return withWorkspaceApi(workspaceId, "tenants-agents", async ({ workspace, db }) => {
    const [parties, commissions] = await Promise.all([
      db.party.findMany({
        where: {
          businessId: workspace.id,
          isActive: true,
          partyType: { in: ["TENANT", "BUYER", "BOTH"] },
        },
        orderBy: { name: "asc" },
      }),
      db.agentCommission.findMany({
        where: { businessId: workspace.id },
        orderBy: { dealDate: "desc" },
      }),
    ]);

    return NextResponse.json({
      tenantsBuyers: parties.map((p) => ({
        id: p.id,
        name: p.name,
        partyType: p.partyType,
        phone: p.phone,
        cnic: p.cnic,
        currentBalance: Number(p.currentBalance),
      })),
      commissions: commissions.map((c) => ({
        id: c.id,
        agentName: c.agentName,
        agentPhone: c.agentPhone,
        dealValue: Number(c.dealValue),
        commissionRate: Number(c.commissionRate),
        commissionAmount: Number(c.commissionAmount),
        paidAmount: Number(c.paidAmount),
        status: c.status,
        dealDate: c.dealDate.toISOString(),
      })),
    });
  });
}

export async function POST(
  req: Request,
  { params }: { params: Promise<{ workspaceId: string }> }
) {
  const { workspaceId } = await params;
  return withWorkspaceApi(workspaceId, "tenants-agents", async ({ workspace, db }) => {
    const body = await req.json();

    if (body.action === "PAY_COMMISSION") {
      const parsed = payCommissionSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json({ error: "Invalid commission payout." }, { status: 400 });
      }
      const d = parsed.data;
      await db.$transaction(async (tx) => {
        const c = await tx.agentCommission.findFirst({
          where: { id: d.commissionId, businessId: workspace.id },
        });
        if (!c) throw new Error("Commission record not found.");

        const nextPaid = Math.min(Number(c.commissionAmount), Number(c.paidAmount) + d.amountPkr);
        await tx.agentCommission.update({
          where: { id: c.id },
          data: {
            paidAmount: nextPaid,
            status: nextPaid >= Number(c.commissionAmount) ? "PAID" : "APPROVED",
          },
        });

        const now = new Date();
        await appendLedgerTransaction(tx, {
          businessId: workspace.id,
          partyName: c.agentName,
          direction: "OUT",
          source: "COMMISSION",
          account: d.account,
          amountPkr: d.amountPkr,
          referenceCode: generateDocCode("COM"),
          referenceId: c.id,
          description: `Broker Commission Payout (${c.agentName})`,
          occurredAt: now,
        });

        await upsertDailyMetric(tx, workspace.id, now, {
          expensesPkr: d.amountPkr,
          moneyOutPkr: d.amountPkr,
        });
      });

      return NextResponse.json({ ok: true });
    }

    const parsed = createCommissionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid commission payload." }, { status: 400 });
    }
    const d = parsed.data;
    const commissionAmount = (d.dealValue * d.commissionRate) / 100;

    const created = await db.agentCommission.create({
      data: {
        businessId: workspace.id,
        propertyUnitId: d.propertyUnitId || null,
        agentName: d.agentName,
        agentPhone: d.agentPhone || null,
        dealValue: d.dealValue,
        commissionRate: d.commissionRate,
        commissionAmount,
        status: "PENDING",
      },
    });

    return NextResponse.json({ id: created.id }, { status: 201 });
  });
}
