import { Suspense } from "react";
import { AdminUsersClient } from "@/components/admin/AdminUsersClient";
import { requirePlatformAdmin } from "@/lib/guards/adminGuard";

async function AdminUsersLoader() {
  const { db } = await requirePlatformAdmin();
  const users = await db.user.findMany({
    include: {
      ownedWorkspaces: { select: { id: true, name: true } },
      staffMemberships: {
        where: { isActive: true },
        select: { businessId: true },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  return (
    <AdminUsersClient
      initialUsers={users.map((u) => {
        const wsIds = new Set([
          ...u.ownedWorkspaces.map((w) => w.id),
          ...u.staffMemberships.map((s) => s.businessId),
        ]);
        return {
          id: u.id,
          fullName: u.fullName,
          email: u.email,
          phone: u.phone,
          isSuperAdmin: u.isSuperAdmin,
          isActive: u.isActive,
          workspaceCount: wsIds.size,
          workspaceNames: u.ownedWorkspaces.map((w) => w.name),
        };
      })}
    />
  );
}

export default function AdminUsersPage() {
  return (
    <Suspense
      fallback={
        <div className="rounded-[12px] border border-[var(--border-default)] bg-[var(--bg-card)] p-6 text-xs text-[var(--text-muted)]">
          Loading users...
        </div>
      }
    >
      <AdminUsersLoader />
    </Suspense>
  );
}
