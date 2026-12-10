import { Suspense } from "react";
import { RealEstatePropertiesClient } from "@/components/workspace/verticals/RealEstatePropertiesClient";
import { requireWorkspaceAccess } from "@/lib/guards/workspaceGuard";

async function PropertiesLoader({
  params,
}: {
  params: Promise<{ workspaceId: string }>;
}) {
  const { workspaceId } = await params;
  const { workspace, db } = await requireWorkspaceAccess(
    workspaceId,
    "properties"
  );

  const [units, parties, rentBills, propInstallments] = await Promise.all([
    db.propertyUnit.findMany({
      where: { businessId: workspace.id },
      orderBy: [{ projectName: "asc" }, { unitCode: "asc" }],
    }),
    db.party.findMany({
      where: { businessId: workspace.id, isActive: true },
      select: { id: true, name: true, partyType: true },
      orderBy: { name: "asc" },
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

  const pMap = new Map(parties.map((p) => [p.id, p.name]));
  const dueByUnit = new Map<string, number>();

  for (const b of rentBills) {
    dueByUnit.set(
      b.propertyUnitId,
      (dueByUnit.get(b.propertyUnitId) ?? 0) +
        Math.max(0, Number(b.totalAmount) - Number(b.paidAmount))
    );
  }
  for (const pi of propInstallments) {
    dueByUnit.set(
      pi.propertyUnitId,
      (dueByUnit.get(pi.propertyUnitId) ?? 0) +
        Math.max(0, Number(pi.totalPrice) - Number(pi.paidAmount))
    );
  }

  return (
    <RealEstatePropertiesClient
      workspaceId={workspace.id}
      parties={parties}
      initialUnits={units.map((u) => ({
        id: u.id,
        projectName: u.projectName,
        unitCode: u.unitCode,
        unitType: u.unitType,
        areaSize: u.areaSize,
        monthlyRent: u.monthlyRent ? Number(u.monthlyRent) : null,
        salePrice: u.salePrice ? Number(u.salePrice) : null,
        securityDeposit: u.securityDeposit ? Number(u.securityDeposit) : null,
        tenantPartyId: u.tenantPartyId,
        tenantName: u.tenantPartyId ? pMap.get(u.tenantPartyId) ?? "Assigned" : null,
        sellerPartyId: u.sellerPartyId,
        sellerName: u.sellerPartyId ? pMap.get(u.sellerPartyId) ?? "Seller" : null,
        occupancyStatus: u.occupancyStatus,
        dueBalance: dueByUnit.get(u.id) ?? 0,
      }))}
    />
  );
}

export default function PropertiesPage({
  params,
}: {
  params: Promise<{ workspaceId: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="rounded-[12px] border border-[var(--border-default)] bg-[var(--bg-card)] p-6 text-xs text-[var(--text-muted)]">
          Loading properties...
        </div>
      }
    >
      <PropertiesLoader params={params} />
    </Suspense>
  );
}
