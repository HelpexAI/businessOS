import { NextResponse } from "next/server";
import { z } from "zod";
import { withWorkspaceApi } from "@/lib/api/workspaceRoute";

const propertyPayloadSchema = z.object({
  projectName: z.string().trim().min(1),
  unitCode: z.string().trim().min(1),
  unitType: z.enum(["SHOP", "APARTMENT", "HOUSE", "PLOT", "OFFICE", "WAREHOUSE"]),
  areaSize: z.string().trim().optional(),
  monthlyRent: z.coerce.number().min(0).optional().nullable(),
  salePrice: z.coerce.number().min(0).optional().nullable(),
  securityDeposit: z.coerce.number().min(0).optional().nullable(),
  tenantPartyId: z.string().uuid().optional().or(z.literal("")).nullable(),
  sellerPartyId: z.string().uuid().optional().or(z.literal("")).nullable(),
  occupancyStatus: z
    .enum(["VACANT", "RENTED", "SOLD_INSTALLMENT", "SOLD_FULL", "MAINTENANCE"])
    .default("VACANT"),
});

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ workspaceId: string }> }
) {
  const { workspaceId } = await params;
  return withWorkspaceApi(workspaceId, "properties", async ({ workspace, db }) => {
    const [units, parties, rentBills, propInstallments] = await Promise.all([
      db.propertyUnit.findMany({
        where: { businessId: workspace.id },
        orderBy: [{ projectName: "asc" }, { unitCode: "asc" }],
      }),
      db.party.findMany({
        where: { businessId: workspace.id, isActive: true },
        select: { id: true, name: true, partyType: true },
      }),
      db.rentMeterBill.findMany({
        where: { businessId: workspace.id, status: { in: ["UNPAID", "PARTIAL"] } },
        select: { propertyUnitId: true, totalAmount: true, paidAmount: true },
      }),
      db.propertyInstallment.findMany({
        where: { businessId: workspace.id, status: "ACTIVE" },
        select: { propertyUnitId: true, totalPrice: true, paidAmount: true },
      }),
    ]);

    const partyMap = new Map(parties.map((p) => [p.id, p.name]));
    const dueByUnit = new Map<string, number>();

    for (const b of rentBills) {
      const due = Math.max(0, Number(b.totalAmount) - Number(b.paidAmount));
      dueByUnit.set(b.propertyUnitId, (dueByUnit.get(b.propertyUnitId) ?? 0) + due);
    }
    for (const pi of propInstallments) {
      const due = Math.max(0, Number(pi.totalPrice) - Number(pi.paidAmount));
      dueByUnit.set(pi.propertyUnitId, (dueByUnit.get(pi.propertyUnitId) ?? 0) + due);
    }

    return NextResponse.json({
      units: units.map((u) => ({
        id: u.id,
        projectName: u.projectName,
        unitCode: u.unitCode,
        unitType: u.unitType,
        areaSize: u.areaSize,
        monthlyRent: u.monthlyRent ? Number(u.monthlyRent) : null,
        salePrice: u.salePrice ? Number(u.salePrice) : null,
        securityDeposit: u.securityDeposit ? Number(u.securityDeposit) : null,
        tenantPartyId: u.tenantPartyId,
        tenantName: u.tenantPartyId ? partyMap.get(u.tenantPartyId) ?? "Assigned" : null,
        sellerPartyId: u.sellerPartyId,
        sellerName: u.sellerPartyId ? partyMap.get(u.sellerPartyId) ?? "Seller" : null,
        occupancyStatus: u.occupancyStatus,
        dueBalance: dueByUnit.get(u.id) ?? 0,
      })),
    });
  });
}

export async function POST(
  req: Request,
  { params }: { params: Promise<{ workspaceId: string }> }
) {
  const { workspaceId } = await params;
  return withWorkspaceApi(workspaceId, "properties", async ({ workspace, db }) => {
    const body = await req.json();
    const parsed = propertyPayloadSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid property fields." }, { status: 400 });
    }

    const d = parsed.data;
    const unit = await db.propertyUnit.create({
      data: {
        businessId: workspace.id,
        projectName: d.projectName,
        unitCode: d.unitCode,
        unitType: d.unitType,
        areaSize: d.areaSize || null,
        monthlyRent: d.monthlyRent ?? null,
        salePrice: d.salePrice ?? null,
        securityDeposit: d.securityDeposit ?? null,
        tenantPartyId: d.tenantPartyId || null,
        sellerPartyId: d.sellerPartyId || null,
        occupancyStatus: d.occupancyStatus,
      },
    });

    return NextResponse.json({ id: unit.id }, { status: 201 });
  });
}
