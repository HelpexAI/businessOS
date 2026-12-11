import { Suspense } from "react";
import { AdminTabControlsClient } from "@/components/admin/AdminTabControlsClient";
import { requirePlatformAdmin } from "@/lib/guards/adminGuard";
import type { BusinessType } from "@/generated/prisma/enums";

async function AdminTabControlsLoader() {
  const { db } = await requirePlatformAdmin();
  const [configs, groupedWorkspaces] = await Promise.all([
    db.businessTypeTabConfig.findMany(),
    db.businessWorkspace.groupBy({
      by: ["businessType"],
      _count: { id: true },
    }),
  ]);

  const initialDisabledByType: Record<BusinessType, string[]> = {
    KIRYANA: [],
    MEDICAL: [],
    ELECTRONICS: [],
    WHOLESALE: [],
    REAL_ESTATE: [],
  };
  const initialSuspendedByType: Record<BusinessType, boolean> = {
    KIRYANA: false,
    MEDICAL: false,
    ELECTRONICS: false,
    WHOLESALE: false,
    REAL_ESTATE: false,
  };
  for (const cfg of configs) {
    initialDisabledByType[cfg.businessType] = cfg.disabledTabs;
    initialSuspendedByType[cfg.businessType] = cfg.isSuspended;
  }

  const workspaceCountsByType: Record<BusinessType, number> = {
    KIRYANA: 0,
    MEDICAL: 0,
    ELECTRONICS: 0,
    WHOLESALE: 0,
    REAL_ESTATE: 0,
  };
  for (const row of groupedWorkspaces) {
    workspaceCountsByType[row.businessType] = row._count.id;
  }

  return (
    <AdminTabControlsClient
      initialDisabledByType={initialDisabledByType}
      initialSuspendedByType={initialSuspendedByType}
      workspaceCountsByType={workspaceCountsByType}
    />
  );
}

export default function AdminTabControlsPage() {
  return (
    <Suspense
      fallback={
        <div className="rounded-[12px] border border-[var(--border-default)] bg-[var(--bg-card)] p-6 text-xs text-[var(--text-muted)]">
          Loading platform controls...
        </div>
      }
    >
      <AdminTabControlsLoader />
    </Suspense>
  );
}
