import { Suspense } from "react";
import { WholesaleGodownsClient } from "@/components/workspace/verticals/WholesaleGodownsClient";
import { requireWorkspaceAccess } from "@/lib/guards/workspaceGuard";

async function GodownsLoader({
  params,
}: {
  params: Promise<{ workspaceId: string }>;
}) {
  const { workspaceId } = await params;
  const { workspace, db } = await requireWorkspaceAccess(workspaceId, "godowns");

  const [godowns, transfers, items] = await Promise.all([
    db.godown.findMany({
      where: { businessId: workspace.id, isActive: true },
      orderBy: { name: "asc" },
    }),
    db.stockTransfer.findMany({
      where: { businessId: workspace.id },
      orderBy: { transferredAt: "desc" },
      take: 50,
    }),
    db.inventoryItem.findMany({
      where: { businessId: workspace.id, isActive: true },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
  ]);

  const gMap = new Map(godowns.map((g) => [g.id, g.name]));
  const iMap = new Map(items.map((i) => [i.id, i.name]));

  return (
    <WholesaleGodownsClient
      workspaceId={workspace.id}
      initialGodowns={godowns.map((g) => ({
        id: g.id,
        name: g.name,
        code: g.code,
        location: g.location,
        managerName: g.managerName,
      }))}
      initialTransfers={transfers.map((t) => ({
        id: t.id,
        fromGodownName: gMap.get(t.fromGodownId) ?? "Godown",
        toGodownName: gMap.get(t.toGodownId) ?? "Destination",
        itemName: iMap.get(t.inventoryItemId) ?? "Item",
        quantity: Number(t.quantity),
        status: t.status,
        transferredAt: t.transferredAt.toISOString(),
      }))}
      items={items}
    />
  );
}

export default function GodownsPage({
  params,
}: {
  params: Promise<{ workspaceId: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="rounded-[12px] border border-[var(--border-default)] bg-[var(--bg-card)] p-6 text-xs text-[var(--text-muted)]">
          Loading godowns &amp; transfers...
        </div>
      }
    >
      <GodownsLoader params={params} />
    </Suspense>
  );
}
