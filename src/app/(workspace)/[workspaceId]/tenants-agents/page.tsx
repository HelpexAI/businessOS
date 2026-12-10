import { Suspense } from "react";
import { RealEstateTenantsAgentsClient } from "@/components/workspace/verticals/RealEstateTenantsAgentsClient";
import { requireWorkspaceAccess } from "@/lib/guards/workspaceGuard";

async function TenantsAgentsLoader({
  params,
}: {
  params: Promise<{ workspaceId: string }>;
}) {
  const { workspaceId } = await params;
  const { workspace, db } = await requireWorkspaceAccess(
    workspaceId,
    "tenants-agents"
  );

  const [parties, commissions] = await Promise.all([
    db.party.findMany({
      where: {
        businessId: workspace.id,
        isActive: true,
        partyType: { in: ["TENANT", "BUYER", "BOTH"] },
      },
      orderBy: { name: "asc" },
    }),
    db.agentCommission.findMany({
      where: { businessId: workspace.id },
      orderBy: { dealDate: "desc" },
    }),
  ]);

  return (
    <RealEstateTenantsAgentsClient
      workspaceId={workspace.id}
      initialTenantsBuyers={parties.map((p) => ({
        id: p.id,
        name: p.name,
        partyType: p.partyType,
        phone: p.phone,
        currentBalance: Number(p.currentBalance),
      }))}
      initialCommissions={commissions.map((c) => ({
        id: c.id,
        agentName: c.agentName,
        agentPhone: c.agentPhone,
        dealValue: Number(c.dealValue),
        commissionRate: Number(c.commissionRate),
        commissionAmount: Number(c.commissionAmount),
        paidAmount: Number(c.paidAmount),
        status: c.status,
      }))}
    />
  );
}

export default function TenantsAgentsPage({
  params,
}: {
  params: Promise<{ workspaceId: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="rounded-[12px] border border-[var(--border-default)] bg-[var(--bg-card)] p-6 text-xs text-[var(--text-muted)]">
          Loading tenants &amp; agents...
        </div>
      }
    >
      <TenantsAgentsLoader params={params} />
    </Suspense>
  );
}
