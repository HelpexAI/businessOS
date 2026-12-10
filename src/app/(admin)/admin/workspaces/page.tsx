import { Suspense } from "react";
import { AdminWorkspacesClient } from "@/components/admin/AdminWorkspacesClient";
import { requirePlatformAdmin } from "@/lib/guards/adminGuard";

async function AdminWorkspacesLoader() {
  const { db } = await requirePlatformAdmin();
  const workspaces = await db.businessWorkspace.findMany({
    include: { owner: { select: { email: true } } },
    orderBy: { createdAt: "desc" },
  });

  return (
    <AdminWorkspacesClient
      initialWorkspaces={workspaces.map((w) => ({
        id: w.id,
        name: w.name,
        businessType: w.businessType,
        ownerEmail: w.owner.email,
        city: w.city,
        subscriptionStatus: w.subscriptionStatus,
        monthlyPricePkr: w.monthlyPricePkr,
      }))}
    />
  );
}

export default function AdminWorkspacesPage() {
  return (
    <Suspense
      fallback={
        <div className="rounded-[12px] border border-[var(--border-default)] bg-[var(--bg-card)] p-6 text-xs text-[var(--text-muted)]">
          Loading workspaces directory...
        </div>
      }
    >
      <AdminWorkspacesLoader />
    </Suspense>
  );
}
