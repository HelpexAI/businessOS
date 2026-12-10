import { Suspense } from "react";
import { KhataClient } from "@/components/workspace/KhataClient";
import { requireWorkspaceAccess } from "@/lib/guards/workspaceGuard";

async function KhataLoader({
  params,
}: {
  params: Promise<{ workspaceId: string }>;
}) {
  const { workspaceId } = await params;
  const { workspace, db } = await requireWorkspaceAccess(workspaceId, "khata");

  const parties = await db.party.findMany({
    where: { businessId: workspace.id, isActive: true },
    orderBy: [{ currentBalance: "desc" }, { name: "asc" }],
  });

  return (
    <KhataClient
      workspaceId={workspace.id}
      businessType={workspace.businessType}
      initialParties={parties.map((p) => ({
        id: p.id,
        name: p.name,
        partyType: p.partyType,
        phone: p.phone,
        city: p.city,
        currentBalance: Number(p.currentBalance),
        balanceDir: p.balanceDir,
      }))}
    />
  );
}

export default function KhataPage({
  params,
}: {
  params: Promise<{ workspaceId: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="rounded-[12px] border border-[var(--border-default)] bg-[var(--bg-card)] p-6 text-xs text-[var(--text-muted)]">
          Loading Khata ledger...
        </div>
      }
    >
      <KhataLoader params={params} />
    </Suspense>
  );
}
