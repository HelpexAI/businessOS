import { Suspense } from "react";
import { ElectronicsRepairsClient } from "@/components/workspace/verticals/ElectronicsRepairsClient";
import { requireWorkspaceAccess } from "@/lib/guards/workspaceGuard";

async function RepairsLoader({
  params,
}: {
  params: Promise<{ workspaceId: string }>;
}) {
  const { workspaceId } = await params;
  const { workspace, db } = await requireWorkspaceAccess(workspaceId, "repairs");

  const tickets = await db.repairTicket.findMany({
    where: { businessId: workspace.id },
    orderBy: { receivedAt: "desc" },
  });

  return (
    <ElectronicsRepairsClient
      workspaceId={workspace.id}
      initialTickets={tickets.map((t) => ({
        id: t.id,
        ticketNo: t.ticketNo,
        customerName: t.customerName,
        deviceName: t.deviceName,
        imeiOrSerial: t.imeiOrSerial,
        faultSummary: t.faultSummary,
        isWarranty: t.isWarranty,
        estimatedCost: Number(t.estimatedCost),
        status: t.status,
      }))}
    />
  );
}

export default function RepairsPage({
  params,
}: {
  params: Promise<{ workspaceId: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="rounded-[12px] border border-[var(--border-default)] bg-[var(--bg-card)] p-6 text-xs text-[var(--text-muted)]">
          Loading repair tickets...
        </div>
      }
    >
      <RepairsLoader params={params} />
    </Suspense>
  );
}
