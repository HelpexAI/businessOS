import { Suspense } from "react";
import { ElectronicsImeiClient } from "@/components/workspace/verticals/ElectronicsImeiClient";
import { requireWorkspaceAccess } from "@/lib/guards/workspaceGuard";

async function ImeiLoader({
  params,
}: {
  params: Promise<{ workspaceId: string }>;
}) {
  const { workspaceId } = await params;
  const { workspace, db } = await requireWorkspaceAccess(workspaceId, "imei");

  const serials = await db.deviceSerial.findMany({
    where: { businessId: workspace.id },
    orderBy: { createdAt: "desc" },
    take: 150,
  });

  return (
    <ElectronicsImeiClient
      workspaceId={workspace.id}
      initialSerials={serials.map((s) => ({
        id: s.id,
        imeiOrSerial: s.imeiOrSerial,
        secondaryImei: s.secondaryImei,
        brandModel: s.brandModel,
        warrantyMonths: s.warrantyMonths,
        warrantyEndsAt: s.warrantyEndsAt ? s.warrantyEndsAt.toISOString() : null,
        status: s.status,
      }))}
    />
  );
}

export default function ImeiPage({
  params,
}: {
  params: Promise<{ workspaceId: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="rounded-[12px] border border-[var(--border-default)] bg-[var(--bg-card)] p-6 text-xs text-[var(--text-muted)]">
          Loading IMEI registry...
        </div>
      }
    >
      <ImeiLoader params={params} />
    </Suspense>
  );
}
