import { Suspense } from "react";
import {
  InventoryClient,
  type InventoryBatchDTO,
} from "@/components/workspace/InventoryClient";
import { requireWorkspaceAccess } from "@/lib/guards/workspaceGuard";

async function InventoryLoader({
  params,
}: {
  params: Promise<{ workspaceId: string }>;
}) {
  const { workspaceId } = await params;
  const { workspace, db } = await requireWorkspaceAccess(workspaceId, "inventory");

  const [items, rawBatches] = await Promise.all([
    db.inventoryItem.findMany({
      where: { businessId: workspace.id, isActive: true },
      orderBy: { name: "asc" },
    }),
    workspace.businessType === "MEDICAL"
      ? db.medicineBatch.findMany({
          where: { businessId: workspace.id },
          orderBy: { receivedAt: "desc" },
        })
      : Promise.resolve([]),
  ]);

  const batchesByItem: Record<string, InventoryBatchDTO[]> = {};
  if (workspace.businessType === "MEDICAL" && rawBatches.length > 0) {
    for (const batch of rawBatches) {
      const targetItemId = batch.inventoryItemId;
      if (!batchesByItem[targetItemId]) {
        batchesByItem[targetItemId] = [];
      }
      batchesByItem[targetItemId].push({
        id: batch.id,
        batchNumber: batch.batchNumber,
        formulaSalt: batch.formulaName,
        manufacturer: batch.manufacturer,
        vendorName: batch.vendorName,
        receivedAt: batch.receivedAt.toISOString(),
        expiryDate: batch.expiryDate.toISOString(),
        quantityOnHand: Number(batch.quantityOnHand),
        purchaseRate: Number(batch.purchaseRate),
        mrp: Number(batch.mrpRate),
      });
    }
  }

  return (
    <InventoryClient
      workspaceId={workspace.id}
      batchesByItem={batchesByItem}
      initialItems={items.map((item) => ({
        id: item.id,
        sku: item.sku,
        barcode: item.barcode,
        name: item.name,
        category: item.category,
        unit: item.unit,
        costPrice: Number(item.costPrice),
        salePrice: Number(item.salePrice),
        stockQty: Number(item.stockQty),
        reorderLevel: Number(item.reorderLevel),
      }))}
    />
  );
}

export default function InventoryPage({
  params,
}: {
  params: Promise<{ workspaceId: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="rounded-[12px] border border-[var(--border-default)] bg-[var(--bg-card)] p-6 text-xs text-[var(--text-muted)]">
          Loading inventory...
        </div>
      }
    >
      <InventoryLoader params={params} />
    </Suspense>
  );
}
