import { Suspense } from "react";
import { RealEstateInstallmentsClient } from "@/components/workspace/verticals/RealEstateInstallmentsClient";
import { requireWorkspaceAccess } from "@/lib/guards/workspaceGuard";

async function PropertyInstallmentsLoader({
  params,
}: {
  params: Promise<{ workspaceId: string }>;
}) {
  const { workspaceId } = await params;
  const { workspace, db } = await requireWorkspaceAccess(
    workspaceId,
    "property-installments"
  );

  const [schedules, units, buyers] = await Promise.all([
    db.propertyInstallment.findMany({
      where: { businessId: workspace.id },
      orderBy: { createdAt: "desc" },
    }),
    db.propertyUnit.findMany({
      where: { businessId: workspace.id },
      orderBy: [{ projectName: "asc" }, { unitCode: "asc" }],
    }),
    db.party.findMany({
      where: { businessId: workspace.id, isActive: true },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
  ]);

  const uMap = new Map(units.map((u) => [u.id, `${u.projectName} - ${u.unitCode}`]));
  const bMap = new Map(buyers.map((b) => [b.id, b.name]));

  return (
    <RealEstateInstallmentsClient
      workspaceId={workspace.id}
      units={units.map((u) => ({
        id: u.id,
        label: `${u.projectName} - ${u.unitCode}`,
      }))}
      buyers={buyers}
      initialSchedules={schedules.map((s) => ({
        id: s.id,
        scheduleNo: s.scheduleNo,
        unitLabel: uMap.get(s.propertyUnitId) ?? "Unit",
        buyerName: bMap.get(s.partyId) ?? "Buyer",
        totalPrice: Number(s.totalPrice),
        paidAmount: Number(s.paidAmount),
        balance: Math.max(0, Number(s.totalPrice) - Number(s.paidAmount)),
        installmentAmount: Number(s.installmentAmount),
        frequency: s.frequency,
        nextDueDate: s.nextDueDate ? s.nextDueDate.toISOString() : null,
        status: s.status,
      }))}
    />
  );
}

export default function PropertyInstallmentsPage({
  params,
}: {
  params: Promise<{ workspaceId: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="rounded-[12px] border border-[var(--border-default)] bg-[var(--bg-card)] p-6 text-xs text-[var(--text-muted)]">
          Loading plot &amp; unit installments...
        </div>
      }
    >
      <PropertyInstallmentsLoader params={params} />
    </Suspense>
  );
}
