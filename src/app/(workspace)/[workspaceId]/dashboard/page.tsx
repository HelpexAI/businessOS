import { Suspense } from "react";
import Link from "next/link";
import { Plus } from "lucide-react";
import {
  Badge,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui";
import {
  PaymentModeDonut,
  SalesExpensesChart,
  type DailyBarPoint,
} from "@/components/workspace/DashboardCharts";
import { getTrialDaysLeft } from "@/lib/auth/workspaces";
import { formatPkr } from "@/lib/format";
import { requireWorkspaceAccess } from "@/lib/guards/workspaceGuard";
import { toDateBucket } from "@/lib/ledger/ledgerService";
import { BUSINESS_TYPE_META } from "@/lib/navigation/workspaceTabs";

async function WorkspaceDashboardContent({
  params,
}: {
  params: Promise<{ workspaceId: string }>;
}) {
  const { workspaceId } = await params;
  const { workspace, db, role, allowedTabs } = await requireWorkspaceAccess(
    workspaceId,
    "dashboard"
  );

  const now = new Date();
  const todayBucket = toDateBucket(now);
  const sevenDaysAgo = new Date(todayBucket.getTime() - 6 * 24 * 60 * 60 * 1000);
  const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));

  const [
    todayMetric,
    sevenDayMetrics,
    monthAgg,
    khataReceivableAgg,
    cashTxInAgg,
    raastTxInAgg,
    recentTransactions,
  ] = await Promise.all([
    db.dailyBusinessMetric.findUnique({
      where: {
        businessId_metricDate: {
          businessId: workspace.id,
          metricDate: todayBucket,
        },
      },
    }),
    db.dailyBusinessMetric.findMany({
      where: {
        businessId: workspace.id,
        metricDate: { gte: sevenDaysAgo, lte: todayBucket },
      },
      orderBy: { metricDate: "asc" },
    }),
    db.dailyBusinessMetric.aggregate({
      where: {
        businessId: workspace.id,
        metricDate: { gte: monthStart, lte: todayBucket },
      },
      _sum: {
        expensesTotal: true,
        cashInTotal: true,
        cashOutTotal: true,
        khataIssued: true,
      },
    }),
    db.party.aggregate({
      where: {
        businessId: workspace.id,
        isActive: true,
        balanceDir: "RECEIVABLE",
      },
      _sum: { currentBalance: true },
    }),
    db.transaction.aggregate({
      where: {
        businessId: workspace.id,
        direction: "IN",
        account: "CASH",
        occurredAt: { gte: monthStart },
      },
      _sum: { amount: true },
    }),
    db.transaction.aggregate({
      where: {
        businessId: workspace.id,
        direction: "IN",
        account: { in: ["RAAST_BANK", "EASYPAISA_JAZZCASH"] },
        occurredAt: { gte: monthStart },
      },
      _sum: { amount: true },
    }),
    db.transaction.findMany({
      where: { businessId: workspace.id },
      include: { party: { select: { name: true } } },
      orderBy: { occurredAt: "desc" },
      take: 8,
    }),
  ]);

  const salesToday = Number(todayMetric?.grossSales ?? 0);
  const udhaarReceivable = Number(khataReceivableAgg._sum.currentBalance ?? 0);
  const expensesThisMonth = Number(monthAgg._sum.expensesTotal ?? 0);
  const netCashFlow =
    Number(monthAgg._sum.cashInTotal ?? 0) - Number(monthAgg._sum.cashOutTotal ?? 0);

  // Build 7-day chart points (including empty days for consistent 7-bar axis)
  const metricsByDate = new Map(
    sevenDayMetrics.map((m) => [m.metricDate.toISOString().slice(0, 10), m])
  );
  const chartData: DailyBarPoint[] = [];
  for (let i = 0; i < 7; i += 1) {
    const d = new Date(sevenDaysAgo.getTime() + i * 24 * 60 * 60 * 1000);
    const key = d.toISOString().slice(0, 10);
    const metric = metricsByDate.get(key);
    chartData.push({
      dateLabel: d.toLocaleDateString("en-PK", { weekday: "short", timeZone: "UTC" }),
      salesPkr: Number(metric?.grossSales ?? 0),
      expensesPkr: Number(metric?.expensesTotal ?? 0),
    });
  }

  const paymentBreakdown = {
    cashPkr: Number(cashTxInAgg._sum.amount ?? 0),
    raastBankPkr: Number(raastTxInAgg._sum.amount ?? 0),
    udhaarPkr: Number(monthAgg._sum.khataIssued ?? 0),
  };

  const meta = BUSINESS_TYPE_META[workspace.businessType];
  const trialDaysLeft = getTrialDaysLeft(workspace.trialEndsAt.toISOString());

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-bold tracking-tight text-[var(--text-primary)]">
              {workspace.name}
            </h1>
            <Badge tone={workspace.subscriptionStatus === "TRIAL" ? "warning" : "positive"}>
              {workspace.subscriptionStatus === "TRIAL"
                ? `Trial (${trialDaysLeft}d left)`
                : workspace.subscriptionStatus}
            </Badge>
            <Badge tone="default">{role}</Badge>
          </div>
          <p className="mt-0.5 text-xs text-[var(--text-muted)]">
            {meta.label}
            {workspace.city ? ` • ${workspace.city}` : ""} • Plan:{" "}
            <span className="tabular-nums">{formatPkr(workspace.monthlyPricePkr)}/mo</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={`/${workspace.id}/transactions`}
            className="inline-flex h-9 items-center rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-card)] px-3 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
          >
            All Transactions
          </Link>
          <Link
            href={`/${workspace.id}/${allowedTabs.some((t) => t.id === "pos") ? "pos" : "invoices/new"}`}
            className="inline-flex h-9 items-center gap-1.5 rounded-[8px] border border-[var(--accent-primary)] bg-[var(--accent-primary)] px-3 text-xs font-semibold text-[var(--text-on-accent)] hover:bg-[var(--accent-primary-hover)]"
          >
            <Plus className="h-3.5 w-3.5" strokeWidth={2} />
            <span>{allowedTabs.some((t) => t.id === "pos") ? "Open POS" : "Create Invoice"}</span>
          </Link>
        </div>
      </div>

      {/* 4 KPI Cards with 30px Tabular Numerals */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-[12px] border border-[var(--border-default)] bg-[var(--bg-card)] p-4">
          <p className="text-xs font-medium text-[var(--text-muted)]">Sales Today</p>
          <p className="mt-2 text-[30px] font-bold leading-tight tracking-tight text-[var(--text-primary)] tabular-nums">
            {formatPkr(salesToday)}
          </p>
          <p className="mt-1 text-xs text-[var(--text-muted)] tabular-nums">
            {todayMetric?.salesCount ?? 0} bills today
          </p>
        </div>

        <div className="rounded-[12px] border border-[var(--border-default)] bg-[var(--bg-card)] p-4">
          <p className="text-xs font-medium text-[var(--text-muted)]">Udhaar Receivable</p>
          <p className="mt-2 text-[30px] font-bold leading-tight tracking-tight text-[var(--text-primary)] tabular-nums">
            {formatPkr(udhaarReceivable)}
          </p>
          <p className="mt-1 text-xs text-[var(--semantic-warning)]">
            Open customer Khata balance
          </p>
        </div>

        <div className="rounded-[12px] border border-[var(--border-default)] bg-[var(--bg-card)] p-4">
          <p className="text-xs font-medium text-[var(--text-muted)]">Expenses This Month</p>
          <p className="mt-2 text-[30px] font-bold leading-tight tracking-tight text-[var(--semantic-negative)] tabular-nums">
            {formatPkr(expensesThisMonth)}
          </p>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            Operating &amp; overhead spend
          </p>
        </div>

        <div className="rounded-[12px] border border-[var(--border-default)] bg-[var(--bg-card)] p-4">
          <p className="text-xs font-medium text-[var(--text-muted)]">Net Cash Flow</p>
          <p
            className={`mt-2 text-[30px] font-bold leading-tight tracking-tight tabular-nums ${
              netCashFlow >= 0
                ? "text-[var(--semantic-positive)]"
                : "text-[var(--semantic-negative)]"
            }`}
          >
            {formatPkr(netCashFlow)}
          </p>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            Month-to-date Money In - Out
          </p>
        </div>
      </div>

      {/* 2:1 Chart Row */}
      <div className="grid gap-4 lg:grid-cols-3">
        <SalesExpensesChart data={chartData} />
        <PaymentModeDonut breakdown={paymentBreakdown} />
      </div>

      {/* Recent Activity Table */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              Recent Ledger Activity
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              Immutable Money In / Out entries scoped to {workspace.name}
            </p>
          </div>
          <Link
            href={`/${workspace.id}/transactions`}
            className="text-xs font-semibold text-[var(--accent-primary)] hover:underline"
          >
            View Full Ledger
          </Link>
        </div>

        <TableContainer>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Txn ID</TableHead>
                <TableHead>Source</TableHead>
                <TableHead>Party / Reference</TableHead>
                <TableHead>Account</TableHead>
                <TableHead>Direction</TableHead>
                <TableHead numeric>Amount (PKR)</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {recentTransactions.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center text-xs text-[var(--text-muted)]">
                    No financial activity recorded yet. Create a POS sale, invoice, or expense to start tracking.
                  </TableCell>
                </TableRow>
              ) : (
                recentTransactions.map((tx) => (
                  <TableRow key={tx.id}>
                    <TableCell className="font-semibold tabular-nums">{tx.txnCode}</TableCell>
                    <TableCell>
                      <Badge tone="default">{tx.source}</Badge>
                    </TableCell>
                    <TableCell>
                      {tx.party?.name ?? tx.partyName ?? tx.description ?? "Counter Entry"}
                      {tx.referenceNo ? (
                        <span className="ml-2 text-xs text-[var(--text-muted)] tabular-nums">
                          ({tx.referenceNo})
                        </span>
                      ) : null}
                    </TableCell>
                    <TableCell className="text-xs text-[var(--text-muted)]">
                      {tx.account}
                    </TableCell>
                    <TableCell>
                      <Badge tone={tx.direction === "IN" ? "positive" : "negative"}>
                        {tx.direction}
                      </Badge>
                    </TableCell>
                    <TableCell
                      numeric
                      className={
                        tx.direction === "IN"
                          ? "text-[var(--semantic-positive)]"
                          : "text-[var(--semantic-negative)]"
                      }
                    >
                      {tx.direction === "IN" ? "+" : "-"}
                      {formatPkr(Number(tx.amount))}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </div>
    </div>
  );
}

export default function WorkspaceDashboardPage({
  params,
}: {
  params: Promise<{ workspaceId: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="rounded-[12px] border border-[var(--border-default)] bg-[var(--bg-card)] p-6 text-xs text-[var(--text-muted)]">
          Loading workspace dashboard...
        </div>
      }
    >
      <WorkspaceDashboardContent params={params} />
    </Suspense>
  );
}
