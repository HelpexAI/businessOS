import { NextResponse } from "next/server";
import { z } from "zod";
import { withWorkspaceApi } from "@/lib/api/workspaceRoute";

const updatePropertySchema = z.object({
  projectName: z.string().trim().min(1),
  unitCode: z.string().trim().min(1),
  unitType: z.enum(["SHOP", "APARTMENT", "HOUSE", "PLOT", "OFFICE", "WAREHOUSE"]),
  areaSize: z.string().trim().optional().nullable(),
  monthlyRent: z.coerce.number().min(0).optional().nullable(),
  salePrice: z.coerce.number().min(0).optional().nullable(),
  securityDeposit: z.coerce.number().min(0).optional().nullable(),
  tenantPartyId: z.string().uuid().optional().or(z.literal("")).nullable(),
  sellerPartyId: z.string().uuid().optional().or(z.literal("")).nullable(),
  occupancyStatus: z.enum([
    "VACANT",
    "RENTED",
    "SOLD_INSTALLMENT",
    "SOLD_FULL",
    "MAINTENANCE",
  ]),
});

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ workspaceId: string; propertyId: string }> }
) {
  const { workspaceId, propertyId } = await params;
  return withWorkspaceApi(workspaceId, "properties", async ({ workspace, db }) => {
    const body = await req.json();
    const parsed = updatePropertySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid property fields.", fieldErrors: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const existing = await db.propertyUnit.findFirst({
      where: { id: propertyId, businessId: workspace.id },
    });
    if (!existing) {
      return NextResponse.json({ error: "Property not found." }, { status: 404 });
    }

    const d = parsed.data;
    const updated = await db.propertyUnit.update({
      where: { id: existing.id },
      data: {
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

    return NextResponse.json({
      unit: {
        id: updated.id,
        projectName: updated.projectName,
        unitCode: updated.unitCode,
        unitType: updated.unitType,
        areaSize: updated.areaSize,
        monthlyRent: updated.monthlyRent ? Number(updated.monthlyRent) : null,
        salePrice: updated.salePrice ? Number(updated.salePrice) : null,
        securityDeposit: updated.securityDeposit
          ? Number(updated.securityDeposit)
          : null,
        tenantPartyId: updated.tenantPartyId,
        sellerPartyId: updated.sellerPartyId,
        occupancyStatus: updated.occupancyStatus,
      },
    });
  });
}
