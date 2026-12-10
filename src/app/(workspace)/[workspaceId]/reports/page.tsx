import { Suspense } from "react";
import { ReportsClient } from "@/components/workspace/ReportsClient";
import { requireWorkspaceAccess } from "@/lib/guards/workspaceGuard";

async function ReportsLoader({
  params,
}: {
  params: Promise<{ workspaceId: string }>;
}) {
  const { workspaceId } = await params;
  const { workspace, db } = await requireWorkspaceAccess(workspaceId, "reports");

  const now = new Date();
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 0));

  const metrics = await db.dailyBusinessMetric.findMany({
    where: {
      businessId: workspace.id,
      metricDate: { gte: start, lte: end },
    },
    orderBy: { metricDate: "asc" },
  });

  let grossSales = 0;
  let cogs = 0;
  let expenses = 0;
  let purchases = 0;
  let udhaarRecovered = 0;

  for (const r of metrics) {
    grossSales += Number(r.grossSales);
    cogs += Number(r.cogsTotal);
    expenses += Number(r.expensesTotal);
    purchases += Number(r.purchasesTotal);
    udhaarRecovered += Number(r.khataCollected);
  }

  const netProfit = grossSales - cogs - expenses;
  const monthKey = start.toISOString().slice(0, 7);

  return (
    <ReportsClient
      workspaceId={workspace.id}
      initialData={{
        range: "this_month",
        kpis: { grossSales, cogs, expenses, netProfit },
        monthlyRows:
          metrics.length > 0
            ? [
                {
                  month: monthKey,
                  sales: grossSales,
                  purchases,
                  expenses,
                  udhaarRecovered,
                  netProfit,
                },
              ]
            : [],
      }}
    />
  );
}

export default function ReportsPage({
  params,
}: {
  params: Promise<{ workspaceId: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="rounded-[12px] border border-[var(--border-default)] bg-[var(--bg-card)] p-6 text-xs text-[var(--text-muted)]">
          Loading financial reports...
        </div>
      }
    >
      <ReportsLoader params={params} />
    </Suspense>
  );
}
