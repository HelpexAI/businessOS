import { Suspense } from "react";
import { WholesaleRoutesClient } from "@/components/workspace/verticals/WholesaleRoutesClient";
import { requireWorkspaceAccess } from "@/lib/guards/workspaceGuard";

async function RoutesLoader({
  params,
}: {
  params: Promise<{ workspaceId: string }>;
}) {
  const { workspaceId } = await params;
  const { workspace, db } = await requireWorkspaceAccess(workspaceId, "routes");

  const routes = await db.salesRoute.findMany({
    where: { businessId: workspace.id, isActive: true },
    orderBy: { routeName: "asc" },
  });

  return (
    <WholesaleRoutesClient
      workspaceId={workspace.id}
      initialRoutes={routes.map((r) => ({
        id: r.id,
        routeName: r.routeName,
        areaCoverage: r.areaCoverage,
        assignedRep: r.assignedRep,
        visitDay: r.visitDay,
        creditLimit: Number(r.creditLimit),
        dueBalance: Number(r.dueBalance),
      }))}
    />
  );
}

export default function RoutesPage({
  params,
}: {
  params: Promise<{ workspaceId: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="rounded-[12px] border border-[var(--border-default)] bg-[var(--bg-card)] p-6 text-xs text-[var(--text-muted)]">
          Loading routes &amp; recovery...
        </div>
      }
    >
      <RoutesLoader params={params} />
    </Suspense>
  );
}
