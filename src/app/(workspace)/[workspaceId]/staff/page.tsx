import { Suspense } from "react";
import { StaffClient } from "@/components/workspace/StaffClient";
import { requireWorkspaceAccess } from "@/lib/guards/workspaceGuard";

async function StaffLoader({
  params,
}: {
  params: Promise<{ workspaceId: string }>;
}) {
  const { workspaceId } = await params;
  const { workspace, db } = await requireWorkspaceAccess(workspaceId, "staff");

  const members = await db.businessStaff.findMany({
    where: { businessId: workspace.id },
    include: {
      user: { select: { id: true, fullName: true, email: true } },
    },
    orderBy: { createdAt: "asc" },
  });

  return (
    <StaffClient
      workspaceId={workspace.id}
      initialStaff={members.map((m) => ({
        id: m.id,
        userId: m.userId,
        fullName: m.user.fullName,
        email: m.user.email,
        role: m.role,
        permissions: m.permissions,
        isActive: m.isActive,
      }))}
    />
  );
}

export default function StaffPage({
  params,
}: {
  params: Promise<{ workspaceId: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="rounded-[12px] border border-[var(--border-default)] bg-[var(--bg-card)] p-6 text-xs text-[var(--text-muted)]">
          Loading staff &amp; permissions...
        </div>
      }
    >
      <StaffLoader params={params} />
    </Suspense>
  );
}
