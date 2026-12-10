import { Suspense } from "react";
import { SettingsClient } from "@/components/workspace/SettingsClient";
import { requireWorkspaceAccess } from "@/lib/guards/workspaceGuard";

async function SettingsLoader({
  params,
}: {
  params: Promise<{ workspaceId: string }>;
}) {
  const { workspaceId } = await params;
  const { workspace, db } = await requireWorkspaceAccess(workspaceId, "settings");

  const full = await db.businessWorkspace.findUnique({
    where: { id: workspace.id },
  });

  return (
    <SettingsClient
      workspaceId={workspace.id}
      businessType={workspace.businessType}
      monthlyPricePkr={workspace.monthlyPricePkr}
      initialSubscriptionStatus={workspace.subscriptionStatus}
      initialTrialEndsAt={workspace.trialEndsAt.toISOString()}
      initialDetails={{
        name: full?.name ?? workspace.name,
        phone: full?.phone ?? "",
        city: full?.city ?? "",
        address: full?.address ?? "",
        receiptFooter: full?.receiptFooter ?? "",
      }}
    />
  );
}

export default function SettingsPage({
  params,
}: {
  params: Promise<{ workspaceId: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="rounded-[12px] border border-[var(--border-default)] bg-[var(--bg-card)] p-6 text-xs text-[var(--text-muted)]">
          Loading workspace settings...
        </div>
      }
    >
      <SettingsLoader params={params} />
    </Suspense>
  );
}
