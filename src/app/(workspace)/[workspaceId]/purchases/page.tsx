import { Suspense } from "react";
import { PurchasesClient } from "@/components/workspace/PurchasesClient";
import { RealEstatePurchasesClient } from "@/components/workspace/verticals/RealEstatePurchasesClient";
import { requireWorkspaceAccess } from "@/lib/guards/workspaceGuard";

async function PurchasesLoader({
  params,
}: {
  params: Promise<{ workspaceId: string }>;
}) {
  const { workspaceId } = await params;
  const { workspace, db } = await requireWorkspaceAccess(workspaceId, "purchases");

  const isRealEstate = workspace.businessType === "REAL_ESTATE";

  const [purchases, vendors, items, propertyUnits] = await Promise.all([
    db.purchase.findMany({
      where: { businessId: workspace.id },
      include: { party: { select: { id: true, name: true } }, items: true },
      orderBy: { purchasedAt: "desc" },
      take: 100,
    }),
    db.party.findMany({
      where: {
        businessId: workspace.id,
        isActive: true,
        partyType: {
          in: isRealEstate ? ["SELLER", "VENDOR", "BOTH"] : ["VENDOR", "BOTH"],
        },
      },
      orderBy: { name: "asc" },
    }),
    isRealEstate
      ? Promise.resolve([])
      : db.inventoryItem.findMany({
          where: { businessId: workspace.id, isActive: true },
          orderBy: { name: "asc" },
        }),
    isRealEstate
      ? db.propertyUnit.findMany({
          where: { businessId: workspace.id, purchaseId: { not: null } },
        })
      : Promise.resolve([]),
  ]);

  if (isRealEstate) {
    const propByPurchase = new Map(
      propertyUnits
        .filter((u) => u.purchaseId)
        .map((u) => [u.purchaseId as string, u])
    );

    return (
      <RealEstatePurchasesClient
        workspaceId={workspace.id}
        initialSellers={vendors.map((v) => ({ id: v.id, name: v.name }))}
        initialPurchases={purchases.map((p) => {
          const linkedProp = propByPurchase.get(p.id);
          return {
            id: p.id,
            billNo: p.billNo,
            status: p.status,
            partyId: p.partyId ?? "",
            sellerName: p.party?.name ?? "Seller",
            grandTotal: Number(p.grandTotal),
            paidAmount: Number(p.paidAmount),
            balancePayable: Math.max(0, Number(p.grandTotal) - Number(p.paidAmount)),
            purchasedAt: p.purchasedAt.toISOString(),
            notes: p.notes,
            propertyUnit: linkedProp
              ? {
                  id: linkedProp.id,
                  projectName: linkedProp.projectName,
                  unitCode: linkedProp.unitCode,
                  unitType: linkedProp.unitType,
                  areaSize: linkedProp.areaSize,
                  salePrice: linkedProp.salePrice ? Number(linkedProp.salePrice) : null,
                  monthlyRent: linkedProp.monthlyRent
                    ? Number(linkedProp.monthlyRent)
                    : null,
                }
              : null,
          };
        })}
      />
    );
  }

  return (
    <PurchasesClient
      workspaceId={workspace.id}
      initialPurchases={purchases.map((p) => ({
        id: p.id,
        billNo: p.billNo,
        status: p.status,
        partyId: p.partyId ?? "",
        vendorName: p.party?.name ?? "Supplier",
        grandTotal: Number(p.grandTotal),
        paidAmount: Number(p.paidAmount),
        balancePayable: Math.max(0, Number(p.grandTotal) - Number(p.paidAmount)),
        purchasedAt: p.purchasedAt.toISOString(),
        itemCount: p.items.length,
        notes: p.notes,
        items: p.items.map((item) => ({
          inventoryItemId: item.inventoryItemId ?? "",
          itemName: item.itemName,
          quantity: Number(item.quantity),
          unitCost: Number(item.unitCost),
        })),
      }))}
      initialVendors={vendors.map((v) => ({ id: v.id, name: v.name }))}
      inventoryItems={items.map((i) => ({
        id: i.id,
        name: i.name,
        costPrice: Number(i.costPrice),
      }))}
    />
  );
}

export default function PurchasesPage({
  params,
}: {
  params: Promise<{ workspaceId: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="rounded-[12px] border border-[var(--border-default)] bg-[var(--bg-card)] p-6 text-xs text-[var(--text-muted)]">
          Loading purchases...
        </div>
      }
    >
      <PurchasesLoader params={params} />
    </Suspense>
  );
}
