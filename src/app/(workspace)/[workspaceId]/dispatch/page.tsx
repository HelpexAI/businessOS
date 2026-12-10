import { Suspense } from "react";
import { WholesaleDispatchClient } from "@/components/workspace/verticals/WholesaleDispatchClient";
import { requireWorkspaceAccess } from "@/lib/guards/workspaceGuard";

async function DispatchLoader({
  params,
}: {
  params: Promise<{ workspaceId: string }>;
}) {
  const { workspaceId } = await params;
  const { workspace, db } = await requireWorkspaceAccess(workspaceId, "dispatch");

  const [challans, routes, parties] = await Promise.all([
    db.dispatchChallan.findMany({
      where: { businessId: workspace.id },
      orderBy: { createdAt: "desc" },
      take: 100,
    }),
    db.salesRoute.findMany({
      where: { businessId: workspace.id, isActive: true },
      select: { id: true, routeName: true },
    }),
    db.party.findMany({
      where: { businessId: workspace.id, isActive: true },
      select: { id: true, name: true },
    }),
  ]);

  const rMap = new Map(routes.map((r) => [r.id, r.routeName]));
  const pMap = new Map(parties.map((p) => [p.id, p.name]));

  return (
    <WholesaleDispatchClient
      workspaceId={workspace.id}
      routes={routes.map((r) => ({ id: r.id, name: r.routeName }))}
      parties={parties}
      initialChallans={challans.map((c) => ({
        id: c.id,
        challanNo: c.challanNo,
        challanType: c.challanType,
        routeName: c.salesRouteId ? rMap.get(c.salesRouteId) ?? "—" : "—",
        partyName: c.partyId ? pMap.get(c.partyId) ?? "—" : "—",
        vehicleNo: c.vehicleNo,
        driverName: c.driverName,
        creditAmount: Number(c.creditAmount),
        status: c.status,
        createdAt: c.createdAt.toISOString(),
      }))}
    />
  );
}

export default function DispatchPage({
  params,
}: {
  params: Promise<{ workspaceId: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="rounded-[12px] border border-[var(--border-default)] bg-[var(--bg-card)] p-6 text-xs text-[var(--text-muted)]">
          Loading dispatch &amp; returns...
        </div>
      }
    >
      <DispatchLoader params={params} />
    </Suspense>
  );
}
