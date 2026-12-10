import { NextResponse } from "next/server";
import { z } from "zod";
import { withWorkspaceApi } from "@/lib/api/workspaceRoute";
import { generateDocCode } from "@/lib/ledger/ledgerService";

const challanSchema = z.object({
  challanType: z.enum(["DISPATCH", "SALES_RETURN"]).default("DISPATCH"),
  salesRouteId: z.string().uuid().optional().or(z.literal("")),
  godownId: z.string().uuid().optional().or(z.literal("")),
  partyId: z.string().uuid().optional().or(z.literal("")),
  vehicleNo: z.string().trim().optional(),
  driverName: z.string().trim().optional(),
  creditAmount: z.coerce.number().min(0).default(0),
  notes: z.string().trim().optional(),
});

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ workspaceId: string }> }
) {
  const { workspaceId } = await params;
  return withWorkspaceApi(workspaceId, "dispatch", async ({ workspace, db }) => {
    const [challans, routes, parties] = await Promise.all([
      db.dispatchChallan.findMany({
        where: { businessId: workspace.id },
        orderBy: { createdAt: "desc" },
        take: 100,
      }),
      db.salesRoute.findMany({
        where: { businessId: workspace.id },
        select: { id: true, routeName: true },
      }),
      db.party.findMany({
        where: { businessId: workspace.id },
        select: { id: true, name: true },
      }),
    ]);

    const routeMap = new Map(routes.map((r) => [r.id, r.routeName]));
    const partyMap = new Map(parties.map((p) => [p.id, p.name]));

    return NextResponse.json({
      challans: challans.map((c) => ({
        id: c.id,
        challanNo: c.challanNo,
        challanType: c.challanType,
        routeName: c.salesRouteId ? routeMap.get(c.salesRouteId) ?? "—" : "—",
        partyName: c.partyId ? partyMap.get(c.partyId) ?? "—" : "—",
        vehicleNo: c.vehicleNo,
        driverName: c.driverName,
        creditAmount: Number(c.creditAmount),
        status: c.status,
        createdAt: c.createdAt.toISOString(),
      })),
    });
  });
}

export async function POST(
  req: Request,
  { params }: { params: Promise<{ workspaceId: string }> }
) {
  const { workspaceId } = await params;
  return withWorkspaceApi(workspaceId, "dispatch", async ({ workspace, db }) => {
    const body = await req.json();
    const parsed = challanSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid challan payload." }, { status: 400 });
    }

    const d = parsed.data;
    const prefix = d.challanType === "SALES_RETURN" ? "RET" : "CHL";
    const challan = await db.dispatchChallan.create({
      data: {
        businessId: workspace.id,
        challanNo: generateDocCode(prefix),
        challanType: d.challanType,
        salesRouteId: d.salesRouteId || null,
        godownId: d.godownId || null,
        partyId: d.partyId || null,
        vehicleNo: d.vehicleNo || null,
        driverName: d.driverName || null,
        creditAmount: d.creditAmount,
        status: d.challanType === "SALES_RETURN" ? "RETURNED" : "DISPATCHED",
        dispatchedAt: d.challanType === "DISPATCH" ? new Date() : null,
        manifestItems: d.notes ? { notes: d.notes } : undefined,
      },
    });

    return NextResponse.json({ id: challan.id }, { status: 201 });
  });
}

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ workspaceId: string }> }
) {
  const { workspaceId } = await params;
  return withWorkspaceApi(workspaceId, "dispatch", async ({ workspace, db }) => {
    const body = await req.json();
    const schema = z.object({
      id: z.string().uuid(),
      status: z.enum(["PACKED", "DISPATCHED", "DELIVERED", "RETURNED"]),
    });
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid status." }, { status: 400 });
    }
    await db.dispatchChallan.updateMany({
      where: { id: parsed.data.id, businessId: workspace.id },
      data: {
        status: parsed.data.status,
        deliveredAt: parsed.data.status === "DELIVERED" ? new Date() : undefined,
      },
    });
    return NextResponse.json({ ok: true });
  });
}
