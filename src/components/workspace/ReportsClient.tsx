"use client";

import React, { useState } from "react";
import { Download } from "lucide-react";
import {
  Select,
  StatCard,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui";
import { formatPkr } from "@/lib/format";
import { useSyncedState } from "@/hooks/useSyncedState";

export interface MonthlyPnlRow {
  month: string;
  sales: number;
  purchases: number;
  expenses: number;
  udhaarRecovered: number;
  netProfit: number;
}

export interface ReportsPayload {
  range: string;
  kpis: {
    grossSales: number;
    cogs: number;
    expenses: number;
    netProfit: number;
  };
  monthlyRows: MonthlyPnlRow[];
}

export function ReportsClient({
  workspaceId,
  initialData,
}: {
  workspaceId: string;
  initialData: ReportsPayload;
}) {
  const [range, setRange] = useSyncedState(initialData.range);
  const [data, setData] = useSyncedState<ReportsPayload>(initialData);
  const [loading, setLoading] = useState(false);

  const handleRangeChange = async (nextRange: string) => {
    setRange(nextRange);
    setLoading(true);
    try {
      const res = await fetch(
        `/api/workspaces/${workspaceId}/reports?range=${nextRange}`
      );
      if (res.ok) {
        const json = await res.json();
        setData(json);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[var(--text-primary)]">
            Financial Reports &amp; P&amp;L
          </h1>
          <p className="text-xs text-[var(--text-muted)]">
            Aggregated instantaneously from DailyBusinessMetric rollups.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Select
            value={range}
            onChange={(e) => void handleRangeChange(e.target.value)}
          >
            <option value="this_month">This Month</option>
            <option value="last_month">Last Month</option>
            <option value="this_quarter">This Quarter</option>
          </Select>

          <a
            href={`/api/workspaces/${workspaceId}/reports?range=${range}&format=csv`}
            className="inline-flex h-9 items-center gap-1.5 rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-card)] px-3.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
          >
            <Download className="h-3.5 w-3.5" strokeWidth={1.75} />
            <span>Export CSV</span>
          </a>
        </div>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Gross Sales"
          value={loading ? "..." : formatPkr(data.kpis.grossSales)}
          deltaTone="positive"
        />
        <StatCard
          label="Cost of Goods"
          value={loading ? "..." : formatPkr(data.kpis.cogs)}
        />
        <StatCard
          label="Expenses"
          value={loading ? "..." : formatPkr(data.kpis.expenses)}
          deltaTone="negative"
        />
        <StatCard
          label="Net Profit"
          value={loading ? "..." : formatPkr(data.kpis.netProfit)}
          deltaTone={data.kpis.netProfit >= 0 ? "positive" : "negative"}
          delta={data.kpis.netProfit >= 0 ? "Profit" : "Loss"}
        />
      </div>

      {/* Monthly P&L Summary Table */}
      <TableContainer>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Month</TableHead>
              <TableHead numeric>Sales</TableHead>
              <TableHead numeric>Purchases</TableHead>
              <TableHead numeric>Expenses</TableHead>
              <TableHead numeric>Udhaar Recovered</TableHead>
              <TableHead numeric>Net Profit</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.monthlyRows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="text-center text-xs text-[var(--text-muted)]">
                  No rollup metrics recorded for the selected period.
                </TableCell>
              </TableRow>
            ) : (
              data.monthlyRows.map((row) => (
                <TableRow key={row.month}>
                  <TableCell className="font-semibold tabular-nums">{row.month}</TableCell>
                  <TableCell numeric>{formatPkr(row.sales)}</TableCell>
                  <TableCell numeric>{formatPkr(row.purchases)}</TableCell>
                  <TableCell numeric>{formatPkr(row.expenses)}</TableCell>
                  <TableCell numeric>{formatPkr(row.udhaarRecovered)}</TableCell>
                  <TableCell
                    numeric
                    className={
                      row.netProfit >= 0
                        ? "text-[var(--semantic-positive)]"
                        : "text-[var(--semantic-negative)]"
                    }
                  >
                    {formatPkr(row.netProfit)}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </TableContainer>
    </div>
  );
}
