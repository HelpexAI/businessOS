import { Suspense } from "react";
import { PosClient } from "@/components/workspace/PosClient";
import { requireWorkspaceAccess } from "@/lib/guards/workspaceGuard";

async function PosLoader({
  params,
}: {
  params: Promise<{ workspaceId: string }>;
}) {
  const { workspaceId } = await params;
  const { workspace, db } = await requireWorkspaceAccess(workspaceId, "pos");

  const [products, customers, heldBills, completedSales] = await Promise.all([
    db.inventoryItem.findMany({
      where: { businessId: workspace.id, isActive: true },
      orderBy: { name: "asc" },
    }),
    db.party.findMany({
      where: {
        businessId: workspace.id,
        isActive: true,
        partyType: { in: ["CUSTOMER", "BOTH"] },
      },
      orderBy: { name: "asc" },
    }),
    db.sale.findMany({
      where: { businessId: workspace.id, status: "HOLD" },
      include: { items: true, party: { select: { name: true } } },
      orderBy: { createdAt: "desc" },
    }),
    db.sale.findMany({
      where: { businessId: workspace.id, status: "COMPLETED" },
      include: { items: true, party: { select: { name: true } } },
      orderBy: { soldAt: "desc" },
      take: 50,
    }),
  ]);

  return (
    <PosClient
      workspaceId={workspace.id}
      workspaceName={workspace.name}
      workspaceCity={workspace.city}
      workspacePhone={workspace.phone}
      receiptFooter={workspace.receiptFooter}
      initialProducts={products.map((p) => ({
        id: p.id,
        sku: p.sku,
        barcode: p.barcode,
        name: p.name,
        category: p.category,
        unit: p.unit,
        salePrice: Number(p.salePrice),
        costPrice: Number(p.costPrice),
        stockQty: Number(p.stockQty),
      }))}
      initialCustomers={customers.map((c) => ({
        id: c.id,
        name: c.name,
        phone: c.phone,
        currentBalance: Number(c.currentBalance),
        balanceDir: c.balanceDir,
      }))}
      initialHeldBills={heldBills.map((b) => ({
        id: b.id,
        receiptNo: b.receiptNo,
        partyId: b.partyId,
        partyName: b.party?.name ?? "Walk-in Customer",
        discountTotal: Number(b.discountTotal),
        grandTotal: Number(b.grandTotal),
        createdAt: b.createdAt.toISOString(),
        items: b.items.map((item) => ({
          inventoryItemId: item.inventoryItemId,
          itemName: item.itemName,
          unit: item.unit,
          quantity: Number(item.quantity),
          unitPrice: Number(item.unitPrice),
          costPrice: Number(item.costPrice),
        })),
      }))}
      initialCompletedSales={completedSales.map((s) => {
        const snap = (s.receiptData ?? {}) as {
          paymentMode?: string;
          splitLegs?: Array<{ account: string; amountPkr: number }>;
        };
        return {
          id: s.id,
          receiptNo: s.receiptNo,
          partyId: s.partyId,
          partyName: s.party?.name ?? "Walk-in Customer",
          paymentMethod: s.paymentMethod,
          paymentMode: snap.paymentMode ?? null,
          splitLegs: Array.isArray(snap.splitLegs) ? snap.splitLegs : [],
          subtotal: Number(s.subtotal),
          discountTotal: Number(s.discountTotal),
          grandTotal: Number(s.grandTotal),
          paidAmount: Number(s.paidAmount),
          changeAmount: Number(s.changeAmount),
          receiptFormat: s.receiptFormat === "A4" ? "A4" : "THERMAL_80MM",
          soldAt: s.soldAt.toISOString(),
          items: s.items.map((item) => ({
            inventoryItemId: item.inventoryItemId,
            itemName: item.itemName,
            unit: item.unit,
            quantity: Number(item.quantity),
            unitPrice: Number(item.unitPrice),
            costPrice: Number(item.costPrice),
          })),
        };
      })}
    />
  );
}

export default function PosPage({
  params,
}: {
  params: Promise<{ workspaceId: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="rounded-[12px] border border-[var(--border-default)] bg-[var(--bg-card)] p-6 text-xs text-[var(--text-muted)]">
          Loading POS terminal...
        </div>
      }
    >
      <PosLoader params={params} />
    </Suspense>
  );
}
