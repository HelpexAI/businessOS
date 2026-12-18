import React, { Suspense } from "react";
import { WorkspaceSidebar } from "@/components/workspace/WorkspaceSidebar";
import { getUserWorkspaces } from "@/lib/auth/workspaces";
import { requireWorkspaceAccess } from "@/lib/guards/workspaceGuard";

export const instant = false;

async function WorkspaceShell({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ workspaceId: string }>;
}) {
  const { workspaceId } = await params;
  const { session, workspace } = await requireWorkspaceAccess(workspaceId);
  const workspaces = await getUserWorkspaces(session.sub);

  return (
    <div className="min-h-screen bg-[var(--bg-page)] text-[var(--text-primary)] lg:flex">
      <WorkspaceSidebar
        workspace={{
          id: workspace.id,
          name: workspace.name,
          slug: workspace.slug,
          businessType: workspace.businessType,
          city: workspace.city,
          monthlyPricePkr: workspace.monthlyPricePkr,
          subscriptionStatus: workspace.subscriptionStatus,
          disabledTabs: workspace.disabledTabs,
        }}
        workspaces={
          workspaces.length > 0
            ? workspaces
            : [
                {
                  id: workspace.id,
                  name: workspace.name,
                  slug: workspace.slug,
                  businessType: workspace.businessType,
                  city: workspace.city,
                  monthlyPricePkr: workspace.monthlyPricePkr,
                  subscriptionStatus: workspace.subscriptionStatus,
                  disabledTabs: workspace.disabledTabs,
                },
              ]
        }
        userEmail={session.email}
        isSuperAdmin={session.isSuperAdmin}
      />
      <main className="min-w-0 flex-1">
        <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">{children}</div>
      </main>
    </div>
  );
}

export default function WorkspaceLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ workspaceId: string }>;
}) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[var(--bg-page)]" />}>
      <WorkspaceShell params={params}>{children}</WorkspaceShell>
    </Suspense>
  );
}
