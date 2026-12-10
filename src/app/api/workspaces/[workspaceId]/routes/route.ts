import { NextResponse } from "next/server";
import { z } from "zod";
import { withWorkspaceApi } from "@/lib/api/workspaceRoute";
import {
  appendLedgerTransaction,
  generateDocCode,
  upsertDailyMetric,
} from "@/lib/ledger/ledgerService";

const createRouteSchema = z.object({
  action: z.literal("CREATE_ROUTE"),
  routeName: z.string().trim().min(1),
  areaCoverage: z.string().trim().optional(),
  assignedRep: z.string().trim().optional(),
  visitDay: z.string().trim().optional(),
  creditLimit: z.coerce.number().min(0).default(0),
  dueBalance: z.coerce.number().min(0).default(0),
});

const logRecoverySchema = z.object({
  action: z.literal("LOG_RECOVERY"),
  routeId: z.string().uuid(),
  amountPkr: z.coerce.number().positive(),
  account: z.enum(["CASH", "RAAST_BANK", "EASYPAISA_JAZZCASH"]).default("CASH"),
  notes: z.string().trim().optional(),
});

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ workspaceId: string }> }
) {
  const { workspaceId } = await params;
  return withWorkspaceApi(workspaceId, "routes", async ({ workspace, db }) => {
    const routes = await db.salesRoute.findMany({
      where: { businessId: workspace.id, isActive: true },
      orderBy: { routeName: "asc" },
    });

    return NextResponse.json({
      routes: routes.map((r) => ({
        id: r.id,
        routeName: r.routeName,
        areaCoverage: r.areaCoverage,
        assignedRep: r.assignedRep,
        visitDay: r.visitDay,
        creditLimit: Number(r.creditLimit),
        dueBalance: Number(r.dueBalance),
      })),
    });
  });
}

export async function POST(
  req: Request,
  { params }: { params: Promise<{ workspaceId: string }> }
) {
  const { workspaceId } = await params;
  return withWorkspaceApi(workspaceId, "routes", async ({ workspace, db }) => {
    const body = await req.json();

    if (body.action === "LOG_RECOVERY") {
      const parsed = logRecoverySchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json({ error: "Invalid recovery payload." }, { status: 400 });
      }

      const d = parsed.data;
      await db.$transaction(async (tx) => {
        const route = await tx.salesRoute.findFirst({
          where: { id: d.routeId, businessId: workspace.id },
        });
        if (!route) throw new Error("Sales route not found.");

        const nextDue = Math.max(0, Number(route.dueBalance) - d.amountPkr);
        await tx.salesRoute.update({
          where: { id: route.id },
          data: { dueBalance: nextDue },
        });

        const now = new Date();
        await appendLedgerTransaction(tx, {
          businessId: workspace.id,
          partyName: `${route.routeName} (${route.assignedRep ?? "Route Rep"})`,
          direction: "IN",
          source: "KHATA_RECOVERY",
          account: d.account,
          amountPkr: d.amountPkr,
          referenceCode: generateDocCode("RTE"),
          referenceId: route.id,
          description: d.notes ?? `Route recovery: ${route.routeName}`,
          occurredAt: now,
        });

        await upsertDailyMetric(tx, workspace.id, now, {
          moneyInPkr: d.amountPkr,
          udhaarCollectedPkr: d.amountPkr,
        });
      });

      return NextResponse.json({ ok: true });
    }

    const parsed = createRouteSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid route fields." }, { status: 400 });
    }

    const r = await db.salesRoute.create({
      data: {
        businessId: workspace.id,
        routeName: parsed.data.routeName,
        areaCoverage: parsed.data.areaCoverage || null,
        assignedRep: parsed.data.assignedRep || null,
        visitDay: parsed.data.visitDay || null,
        creditLimit: parsed.data.creditLimit,
        dueBalance: parsed.data.dueBalance,
      },
    });

    return NextResponse.json({ id: r.id }, { status: 201 });
  });
}
