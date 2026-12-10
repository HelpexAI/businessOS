import Link from "next/link";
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
  RevenueByVerticalChart,
  WorkspaceStatusDonut,
} from "@/components/admin/AdminCharts";
import { formatPkr } from "@/lib/format";
import { requirePlatformAdmin } from "@/lib/guards/adminGuard";
import { BUSINESS_TYPE_META } from "@/lib/navigation/workspaceTabs";
import type { BusinessType } from "@/generated/prisma/enums";

const VERTICAL_LABELS: Array<{ type: BusinessType; label: string }> = [
  { type: "KIRYANA", label: "Kiryana" },
  { type: "MEDICAL", label: "Medical" },
  { type: "ELECTRONICS", label: "Electronics" },
  { type: "WHOLESALE", label: "Wholesale" },
  { type: "REAL_ESTATE", label: "Real Estate" },
];

export async function AdminOverviewView() {
  const { db } = await requirePlatformAdmin();

  const workspaces = await db.businessWorkspace.findMany({
    orderBy: { createdAt: "desc" },
  });

  let activePaid = 0;
  let freeTrial = 0;
  let pastDuePlans = 0;
  let suspendedOrDue = 0;
  let mrrTotal = 0;

  const mrrByType = new Map<BusinessType, { mrr: number; count: number }>();

  for (const ws of workspaces) {
    const cur = mrrByType.get(ws.businessType) ?? { mrr: 0, count: 0 };
    cur.count += 1;

    if (ws.subscriptionStatus === "ACTIVE") {
      activePaid += 1;
      mrrTotal += ws.monthlyPricePkr;
      cur.mrr += ws.monthlyPricePkr;
    } else if (ws.subscriptionStatus === "TRIAL") {
      freeTrial += 1;
    } else {
      suspendedOrDue += 1;
      if (ws.subscriptionStatus === "PAST_DUE") {
        pastDuePlans += 1;
      }
    }

    mrrByType.set(ws.businessType, cur);
  }

  const chartPoints = VERTICAL_LABELS.map((v) => ({
    label: v.label,
    mrrPkr: mrrByType.get(v.type)?.mrr ?? 0,
    count: mrrByType.get(v.type)?.count ?? 0,
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[var(--text-primary)]">
            Platform Overview &amp; MRR
          </h1>
          <p className="text-xs text-[var(--text-muted)]">
            Live multi-vertical tenant telemetry across all businessOS workspaces.
          </p>
        </div>

        <Link
          href="/admin/workspaces"
          className="inline-flex h-9 items-center rounded-[8px] border border-[var(--accent-primary)] bg-[var(--accent-primary)] px-3.5 text-xs font-semibold text-[var(--text-on-accent)] hover:bg-[var(--accent-primary-hover)]"
        >
          Manage Workspaces
        </Link>
      </div>

      {/* 4 KPI Cards with 30px Tabular Numerals */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-[12px] border border-[var(--border-default)] bg-[var(--bg-card)] p-4">
          <p className="text-xs font-medium text-[var(--text-muted)]">Monthly Recurring</p>
          <p className="mt-2 text-[30px] font-bold leading-tight tracking-tight text-[var(--accent-primary)] tabular-nums">
            {formatPkr(mrrTotal)}
          </p>
          <p className="mt-1 text-xs text-[var(--text-muted)]">Active paid subscriptions</p>
        </div>

        <div className="rounded-[12px] border border-[var(--border-default)] bg-[var(--bg-card)] p-4">
          <p className="text-xs font-medium text-[var(--text-muted)]">Active Workspaces</p>
          <p className="mt-2 text-[30px] font-bold leading-tight tracking-tight text-[var(--semantic-positive)] tabular-nums">
            {activePaid}
          </p>
          <p className="mt-1 text-xs text-[var(--text-muted)]">Paid &amp; active billing</p>
        </div>

        <div className="rounded-[12px] border border-[var(--border-default)] bg-[var(--bg-card)] p-4">
          <p className="text-xs font-medium text-[var(--text-muted)]">Trial Workspaces</p>
          <p className="mt-2 text-[30px] font-bold leading-tight tracking-tight text-[var(--text-primary)] tabular-nums">
            {freeTrial}
          </p>
          <p className="mt-1 text-xs text-[var(--text-muted)]">60-day trial period</p>
        </div>

        <div className="rounded-[12px] border border-[var(--border-default)] bg-[var(--bg-card)] p-4">
          <p className="text-xs font-medium text-[var(--text-muted)]">Past Due Plans</p>
          <p className="mt-2 text-[30px] font-bold leading-tight tracking-tight text-[var(--semantic-negative)] tabular-nums">
            {pastDuePlans}
          </p>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            {suspendedOrDue} total due / suspended
          </p>
        </div>
      </div>

      {/* 2:1 Chart Row */}
      <div className="grid gap-4 lg:grid-cols-3">
        <RevenueByVerticalChart data={chartPoints} />
        <WorkspaceStatusDonut
          mix={{ activePaid, freeTrial, suspendedOrDue }}
        />
      </div>

      {/* Recent Workspaces Table */}
      <div className="space-y-2">
        <h2 className="text-sm font-semibold text-[var(--text-primary)]">
          Recent Workspaces
        </h2>
        <TableContainer>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Workspace</TableHead>
                <TableHead>Business Type</TableHead>
                <TableHead numeric>Plan Rate</TableHead>
                <TableHead>Status</TableHead>
                <TableHead numeric>MRR</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {workspaces.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-center text-xs text-[var(--text-muted)]">
                    No workspaces provisioned yet.
                  </TableCell>
                </TableRow>
              ) : (
                workspaces.slice(0, 10).map((ws) => (
                  <TableRow key={ws.id}>
                    <TableCell className="font-semibold">{ws.name}</TableCell>
                    <TableCell>
                      <Badge tone="accent">
                        {BUSINESS_TYPE_META[ws.businessType].shortLabel}
                      </Badge>
                    </TableCell>
                    <TableCell numeric>{formatPkr(ws.monthlyPricePkr)}/mo</TableCell>
                    <TableCell>
                      <Badge
                        tone={
                          ws.subscriptionStatus === "ACTIVE"
                            ? "positive"
                            : ws.subscriptionStatus === "TRIAL"
                              ? "warning"
                              : "negative"
                        }
                      >
                        {ws.subscriptionStatus}
                      </Badge>
                    </TableCell>
                    <TableCell numeric>
                      {ws.subscriptionStatus === "ACTIVE"
                        ? formatPkr(ws.monthlyPricePkr)
                        : "Rs. 0"}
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
