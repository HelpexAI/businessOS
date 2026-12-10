import { Suspense } from "react";
import { MedicalControlledClient } from "@/components/workspace/verticals/MedicalControlledClient";
import { requireWorkspaceAccess } from "@/lib/guards/workspaceGuard";

async function ControlledLogLoader({
  params,
}: {
  params: Promise<{ workspaceId: string }>;
}) {
  const { workspaceId } = await params;
  const { workspace, db } = await requireWorkspaceAccess(
    workspaceId,
    "controlled-log"
  );

  const [logs, batches, items] = await Promise.all([
    db.controlledDispensingLog.findMany({
      where: { businessId: workspace.id },
      orderBy: { dispensedAt: "desc" },
      take: 100,
    }),
    db.medicineBatch.findMany({
      where: { businessId: workspace.id },
      orderBy: { expiryDate: "asc" },
    }),
    db.inventoryItem.findMany({
      where: { businessId: workspace.id },
      select: { id: true, name: true },
    }),
  ]);

  const itemMap = new Map(items.map((i) => [i.id, i.name]));

  return (
    <MedicalControlledClient
      workspaceId={workspace.id}
      batches={batches.map((b) => {
        const medicineName = itemMap.get(b.inventoryItemId) ?? "Medicine";
        return {
          id: b.id,
          medicineName,
          label: `${medicineName} (${b.batchNumber})`,
        };
      })}
      initialLogs={logs.map((l) => ({
        id: l.id,
        medicineName: l.medicineName,
        patientName: l.patientName,
        patientCnic: l.patientCnic,
        prescriberName: l.prescriberName,
        prescriptionRef: l.prescriptionRef,
        quantityDispensed: Number(l.quantityDispensed),
        dispensedAt: l.dispensedAt.toISOString(),
      }))}
    />
  );
}

export default function ControlledLogPage({
  params,
}: {
  params: Promise<{ workspaceId: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="rounded-[12px] border border-[var(--border-default)] bg-[var(--bg-card)] p-6 text-xs text-[var(--text-muted)]">
          Loading controlled drug log...
        </div>
      }
    >
      <ControlledLogLoader params={params} />
    </Suspense>
  );
}
