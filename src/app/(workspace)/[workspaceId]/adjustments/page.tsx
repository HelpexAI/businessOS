import { Suspense } from "react";
import { KiryanaAdjustmentsClient } from "@/components/workspace/verticals/KiryanaAdjustmentsClient";
import { requireWorkspaceAccess } from "@/lib/guards/workspaceGuard";

async function AdjustmentsLoader({
  params,
}: {
  params: Promise<{ workspaceId: string }>;
}) {
  const { workspaceId } = await params;
  const { workspace, db } = await requireWorkspaceAccess(workspaceId, "adjustments");

  const [items, adjustments] = await Promise.all([
    db.inventoryItem.findMany({
      where: { businessId: workspace.id, isActive: true },
      orderBy: { name: "asc" },
    }),
    db.stockAdjustment.findMany({
      where: { businessId: workspace.id },
      orderBy: { createdAt: "desc" },
      take: 100,
    }),
  ]);

  const itemMap = new Map(items.map((i) => [i.id, i.name]));

  return (
    <KiryanaAdjustmentsClient
      workspaceId={workspace.id}
      initialItems={items.map((i) => ({
        id: i.id,
        name: i.name,
        stockQty: Number(i.stockQty),
        costPrice: Number(i.costPrice),
        salePrice: Number(i.salePrice),
      }))}
      initialAdjustments={adjustments.map((a) => ({
        id: a.id,
        itemName: itemMap.get(a.inventoryItemId) ?? "Item",
        reason: a.reason,
        quantityDelta: Number(a.quantityDelta),
        previousStock: Number(a.previousStock),
        newStock: Number(a.newStock),
        notes: a.notes,
        adjustedBy: a.adjustedBy,
        createdAt: a.createdAt.toISOString(),
      }))}
    />
  );
}

export default function AdjustmentsPage({
  params,
}: {
  params: Promise<{ workspaceId: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="rounded-[12px] border border-[var(--border-default)] bg-[var(--bg-card)] p-6 text-xs text-[var(--text-muted)]">
          Loading stock adjustments...
        </div>
      }
    >
      <AdjustmentsLoader params={params} />
    </Suspense>
  );
}
