import { Suspense } from "react";
import { RealEstateRentMetersClient } from "@/components/workspace/verticals/RealEstateRentMetersClient";
import { requireWorkspaceAccess } from "@/lib/guards/workspaceGuard";

async function RentMetersLoader({
  params,
}: {
  params: Promise<{ workspaceId: string }>;
}) {
  const { workspaceId } = await params;
  const { workspace, db } = await requireWorkspaceAccess(
    workspaceId,
    "rent-meters"
  );

  const [bills, units, parties] = await Promise.all([
    db.rentMeterBill.findMany({
      where: { businessId: workspace.id },
      orderBy: [{ billingMonth: "desc" }, { createdAt: "desc" }],
    }),
    db.propertyUnit.findMany({
      where: { businessId: workspace.id },
      orderBy: [{ projectName: "asc" }, { unitCode: "asc" }],
    }),
    db.party.findMany({
      where: {
        businessId: workspace.id,
        isActive: true,
        partyType: { in: ["BUYER", "TENANT", "BOTH"] },
      },
      select: { id: true, name: true, phone: true },
      orderBy: { name: "asc" },
    }),
  ]);

  const uMap = new Map(units.map((u) => [u.id, `${u.projectName} - ${u.unitCode}`]));
  const pMap = new Map(parties.map((p) => [p.id, p]));

  return (
    <RealEstateRentMetersClient
      workspaceId={workspace.id}
      units={units.map((u) => ({
        id: u.id,
        label: `${u.projectName} - ${u.unitCode}`,
        monthlyRent: Number(u.monthlyRent ?? 0),
        tenantPartyId: u.tenantPartyId,
      }))}
      tenants={parties.map((p) => ({ id: p.id, name: p.name }))}
      initialBills={bills.map((b) => {
        const tenant = b.partyId ? pMap.get(b.partyId) : undefined;
        return {
          id: b.id,
          propertyUnitId: b.propertyUnitId,
          unitLabel: uMap.get(b.propertyUnitId) ?? "Unit",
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
      })}
    />
  );
}

export default function RentMetersPage({
  params,
}: {
  params: Promise<{ workspaceId: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="rounded-[12px] border border-[var(--border-default)] bg-[var(--bg-card)] p-6 text-xs text-[var(--text-muted)]">
          Loading rent &amp; meters...
        </div>
      }
    >
      <RentMetersLoader params={params} />
    </Suspense>
  );
}
