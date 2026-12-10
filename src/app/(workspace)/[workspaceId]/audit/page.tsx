import { Suspense } from "react";
import { KiryanaAuditClient } from "@/components/workspace/verticals/KiryanaAuditClient";
import { requireWorkspaceAccess } from "@/lib/guards/workspaceGuard";

async function AuditLoader({
  params,
}: {
  params: Promise<{ workspaceId: string }>;
}) {
  const { workspaceId } = await params;
  const { workspace, db } = await requireWorkspaceAccess(workspaceId, "audit");

  const [items, audits] = await Promise.all([
    db.inventoryItem.findMany({
      where: { businessId: workspace.id, isActive: true },
      orderBy: { name: "asc" },
    }),
    db.stockAudit.findMany({
      where: { businessId: workspace.id },
      orderBy: { auditedAt: "desc" },
      take: 30,
    }),
  ]);

  return (
    <KiryanaAuditClient
      workspaceId={workspace.id}
      items={items.map((i) => ({
        id: i.id,
        name: i.name,
        unit: i.unit,
        systemQty: Number(i.stockQty),
        costPrice: Number(i.costPrice),
      }))}
      initialAudits={audits.map((a) => ({
        id: a.id,
        auditTitle: a.auditTitle,
        status: a.status,
        totalItemsChecked: a.totalItemsChecked,
        discrepancyCount: a.discrepancyCount,
        varianceValuePkr: Number(a.varianceValuePkr),
        auditedAt: a.auditedAt.toISOString(),
      }))}
    />
  );
}

export default function AuditPage({
  params,
}: {
  params: Promise<{ workspaceId: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="rounded-[12px] border border-[var(--border-default)] bg-[var(--bg-card)] p-6 text-xs text-[var(--text-muted)]">
          Loading stock audit...
        </div>
      }
    >
      <AuditLoader params={params} />
    </Suspense>
  );
}
