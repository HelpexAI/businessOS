import { Suspense } from "react";
import { MedicalBatchesClient } from "@/components/workspace/verticals/MedicalBatchesClient";
import { requireWorkspaceAccess } from "@/lib/guards/workspaceGuard";

async function BatchesLoader({
  params,
}: {
  params: Promise<{ workspaceId: string }>;
}) {
  const { workspaceId } = await params;
  const { workspace, db } = await requireWorkspaceAccess(workspaceId, "batches");

  const [batches, items, vendors] = await Promise.all([
    db.medicineBatch.findMany({
      where: { businessId: workspace.id },
      orderBy: { expiryDate: "asc" },
    }),
    db.inventoryItem.findMany({
      where: { businessId: workspace.id, isActive: true },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
    db.party.findMany({
      where: {
        businessId: workspace.id,
        isActive: true,
        partyType: { in: ["VENDOR", "BOTH"] },
      },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
  ]);

  const itemMap = new Map(items.map((i) => [i.id, i.name]));

  return (
    <MedicalBatchesClient
      workspaceId={workspace.id}
      medicineItems={items}
      initialVendors={vendors}
      initialBatches={batches.map((b) => ({
        id: b.id,
        inventoryItemId: b.inventoryItemId,
        medicineName: itemMap.get(b.inventoryItemId) ?? "Medicine",
        partyId: b.partyId,
        vendorName: b.vendorName,
        batchNumber: b.batchNumber,
        formulaName: b.formulaName,
        manufacturer: b.manufacturer,
        expiryDate: b.expiryDate.toISOString(),
        receivedAt: b.receivedAt.toISOString(),
        quantityOnHand: Number(b.quantityOnHand),
        purchaseRate: Number(b.purchaseRate),
        mrpRate: Number(b.mrpRate),
        paidAmount: Number(b.paidAmount),
        isNarcotic: b.isNarcotic,
      }))}
    />
  );
}

export default function BatchesPage({
  params,
}: {
  params: Promise<{ workspaceId: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="rounded-[12px] border border-[var(--border-default)] bg-[var(--bg-card)] p-6 text-xs text-[var(--text-muted)]">
          Loading medicine batches...
        </div>
      }
    >
      <BatchesLoader params={params} />
    </Suspense>
  );
}
