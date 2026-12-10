import { Suspense } from "react";
import { ElectronicsInstallmentsClient } from "@/components/workspace/verticals/ElectronicsInstallmentsClient";
import { requireWorkspaceAccess } from "@/lib/guards/workspaceGuard";

async function InstallmentsLoader({
  params,
}: {
  params: Promise<{ workspaceId: string }>;
}) {
  const { workspaceId } = await params;
  const { workspace, db } = await requireWorkspaceAccess(
    workspaceId,
    "installments"
  );

  const [plans, customers] = await Promise.all([
    db.installmentPlan.findMany({
      where: { businessId: workspace.id },
      orderBy: { createdAt: "desc" },
    }),
    db.party.findMany({
      where: { businessId: workspace.id, isActive: true },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
  ]);

  const cMap = new Map(customers.map((c) => [c.id, c.name]));

  return (
    <ElectronicsInstallmentsClient
      workspaceId={workspace.id}
      customers={customers}
      initialPlans={plans.map((p) => ({
        id: p.id,
        planNo: p.planNo,
        customerName: cMap.get(p.partyId) ?? "Customer",
        customerCnic: p.customerCnic,
        totalPayable: Number(p.totalPayable),
        paidAmount: Number(p.paidAmount),
        remainingBalance: Math.max(0, Number(p.totalPayable) - Number(p.paidAmount)),
        monthlyInstallment: Number(p.monthlyInstallment),
        tenureMonths: p.tenureMonths,
        nextDueDate: p.nextDueDate ? p.nextDueDate.toISOString() : null,
        status: p.status,
      }))}
    />
  );
}

export default function InstallmentsPage({
  params,
}: {
  params: Promise<{ workspaceId: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="rounded-[12px] border border-[var(--border-default)] bg-[var(--bg-card)] p-6 text-xs text-[var(--text-muted)]">
          Loading installment plans...
        </div>
      }
    >
      <InstallmentsLoader params={params} />
    </Suspense>
  );
}
