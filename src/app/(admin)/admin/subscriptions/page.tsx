import { Suspense } from "react";
import { AdminSubscriptionsClient } from "@/components/admin/AdminSubscriptionsClient";
import { requirePlatformAdmin } from "@/lib/guards/adminGuard";

async function AdminSubscriptionsLoader() {
  const { db } = await requirePlatformAdmin();
  const [workspaces, payments] = await Promise.all([
    db.businessWorkspace.findMany({
      include: { owner: { select: { email: true } } },
      orderBy: { trialEndsAt: "asc" },
    }),
    db.subscriptionPayment.findMany({
      orderBy: { paidAt: "desc" },
      take: 50,
    }),
  ]);

  const wsMap = new Map(workspaces.map((w) => [w.id, w.name]));

  return (
    <AdminSubscriptionsClient
      initialWorkspaces={workspaces.map((w) => ({
        id: w.id,
        name: w.name,
        businessType: w.businessType,
        ownerEmail: w.owner.email,
        monthlyPricePkr: w.monthlyPricePkr,
        subscriptionStatus: w.subscriptionStatus,
        trialEndsAt: w.trialEndsAt.toISOString(),
      }))}
      initialPayments={payments.map((p) => ({
        id: p.id,
        workspaceName: wsMap.get(p.businessId) ?? "Workspace",
        amountPkr: Number(p.amountPkr),
        paymentMethod: p.paymentMethod,
        referenceNo: p.referenceNo,
        monthsAdded: p.monthsAdded,
        recordedBy: p.recordedBy,
        paidAt: p.paidAt.toISOString(),
      }))}
    />
  );
}

export default function AdminSubscriptionsPage() {
  return (
    <Suspense
      fallback={
        <div className="rounded-[12px] border border-[var(--border-default)] bg-[var(--bg-card)] p-6 text-xs text-[var(--text-muted)]">
          Loading subscriptions...
        </div>
      }
    >
      <AdminSubscriptionsLoader />
    </Suspense>
  );
}
