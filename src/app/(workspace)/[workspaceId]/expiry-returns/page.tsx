import { Suspense } from "react";
import { MedicalExpiryReturnsClient } from "@/components/workspace/verticals/MedicalExpiryReturnsClient";
import { requireWorkspaceAccess } from "@/lib/guards/workspaceGuard";

async function ExpiryReturnsLoader({
  params,
}: {
  params: Promise<{ workspaceId: string }>;
}) {
  const { workspaceId } = await params;
  const { workspace, db } = await requireWorkspaceAccess(
    workspaceId,
    "expiry-returns"
  );

  const [returns, batches, items] = await Promise.all([
    db.expiryReturn.findMany({
      where: { businessId: workspace.id },
      orderBy: { returnedAt: "desc" },
    }),
    db.medicineBatch.findMany({
      where: { businessId: workspace.id },
      orderBy: { expiryDate: "asc" },
    }),
    db.inventoryItem.findMany({
      where: { businessId: workspace.id },
      select: { id: true, name: true },
    }),
  ]);

  const itemMap = new Map(items.map((i) => [i.id, i.name]));
  const batchMap = new Map(
    batches.map((b) => [
      b.id,
      { batchNumber: b.batchNumber, medicineName: itemMap.get(b.inventoryItemId) ?? "Medicine" },
    ])
  );

  return (
    <MedicalExpiryReturnsClient
      workspaceId={workspace.id}
      batches={batches.map((b) => ({
        id: b.id,
        batchNumber: b.batchNumber,
        medicineName: itemMap.get(b.inventoryItemId) ?? "Medicine",
        quantityOnHand: Number(b.quantityOnHand),
      }))}
      initialReturns={returns.map((r) => {
        const meta = batchMap.get(r.medicineBatchId);
        return {
          id: r.id,
          batchNumber: meta?.batchNumber ?? "—",
          medicineName: meta?.medicineName ?? "Medicine",
          distributorName: r.distributorName,
          quantity: Number(r.quantity),
          claimAmount: Number(r.claimAmount),
          status: r.status,
          stockDeducted: r.stockDeducted,
          returnedAt: r.returnedAt.toISOString(),
        };
      })}
    />
  );
}

export default function ExpiryReturnsPage({
  params,
}: {
  params: Promise<{ workspaceId: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="rounded-[12px] border border-[var(--border-default)] bg-[var(--bg-card)] p-6 text-xs text-[var(--text-muted)]">
          Loading expiry returns...
        </div>
      }
    >
      <ExpiryReturnsLoader params={params} />
    </Suspense>
  );
}
