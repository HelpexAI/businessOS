import { Suspense } from "react";
import { NewInvoiceClient } from "@/components/workspace/NewInvoiceClient";
import { requireWorkspaceAccess } from "@/lib/guards/workspaceGuard";

async function NewInvoiceLoader({
  params,
}: {
  params: Promise<{ workspaceId: string }>;
}) {
  const { workspaceId } = await params;
  const { workspace, db } = await requireWorkspaceAccess(workspaceId, "invoices");

  const isRealEstate = workspace.businessType === "REAL_ESTATE";

  const [parties, items, properties] = await Promise.all([
    db.party.findMany({
      where: {
        businessId: workspace.id,
        isActive: true,
        ...(isRealEstate
          ? { partyType: { in: ["BUYER", "TENANT", "BOTH"] } }
          : {}),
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
          where: { businessId: workspace.id },
          orderBy: [{ projectName: "asc" }, { unitCode: "asc" }],
        })
      : Promise.resolve([]),
  ]);

  return (
    <NewInvoiceClient
      workspaceId={workspace.id}
      businessType={workspace.businessType}
      initialParties={parties.map((p) => ({
        id: p.id,
        name: p.name,
        phone: p.phone,
      }))}
      inventoryItems={items.map((i) => ({
        id: i.id,
        name: i.name,
        salePrice: Number(i.salePrice),
        stockQty: Number(i.stockQty),
        unit: i.unit,
      }))}
      propertyUnits={properties.map((u) => ({
        id: u.id,
        label: `${u.projectName} — ${u.unitCode} (${u.unitType})`,
        projectName: u.projectName,
        unitCode: u.unitCode,
        unitType: u.unitType,
        monthlyRent: u.monthlyRent ? Number(u.monthlyRent) : null,
        salePrice: u.salePrice ? Number(u.salePrice) : null,
        tenantPartyId: u.tenantPartyId,
      }))}
    />
  );
}

export default function NewInvoicePage({
  params,
}: {
  params: Promise<{ workspaceId: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="rounded-[12px] border border-[var(--border-default)] bg-[var(--bg-card)] p-6 text-xs text-[var(--text-muted)]">
          Loading invoice builder...
        </div>
      }
    >
      <NewInvoiceLoader params={params} />
    </Suspense>
  );
}
