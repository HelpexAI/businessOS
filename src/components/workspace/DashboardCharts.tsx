"use client";

import React from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui";
import { formatPkr } from "@/lib/format";

export interface DailyBarPoint {
  dateLabel: string;
  salesPkr: number;
  expensesPkr: number;
}

export interface PaymentModeBreakdown {
  cashPkr: number;
  raastBankPkr: number;
  udhaarPkr: number;
}

export function SalesExpensesChart({ data }: { data: DailyBarPoint[] }) {
  const maxVal = Math.max(
    1,
    ...data.flatMap((d) => [d.salesPkr, d.expensesPkr])
  );

  return (
    <Card className="lg:col-span-2">
      <CardHeader>
        <div>
          <CardTitle>7-Day Sales vs. Expenses</CardTitle>
          <CardDescription>
            Pre-aggregated from DailyBusinessMetric rollups
          </CardDescription>
        </div>
        <div className="flex items-center gap-4 text-xs">
          <span className="inline-flex items-center gap-1.5 text-[var(--text-muted)]">
            <span className="inline-block h-2.5 w-2.5 rounded-[2px] bg-[var(--accent-primary)]" />
            <span>Sales</span>
          </span>
          <span className="inline-flex items-center gap-1.5 text-[var(--text-muted)]">
            <span className="inline-block h-2.5 w-2.5 rounded-[2px] bg-[var(--semantic-negative)]" />
            <span>Expenses</span>
          </span>
        </div>
      </CardHeader>
      <CardContent>
        <div className="grid h-52 grid-cols-7 items-end gap-3 border-b border-[var(--border-default)] pb-2 pt-4">
          {data.map((day) => {
            const salesHeight = Math.max(
              day.salesPkr > 0 ? 6 : 2,
              Math.round((day.salesPkr / maxVal) * 150)
            );
            const expenseHeight = Math.max(
              day.expensesPkr > 0 ? 6 : 2,
              Math.round((day.expensesPkr / maxVal) * 150)
            );

            return (
              <div
                key={day.dateLabel}
                className="flex h-full flex-col items-center justify-end gap-2"
              >
                <div className="flex items-end gap-1.5">
                  <div
                    title={`Sales: ${formatPkr(day.salesPkr)}`}
                    style={{ height: `${salesHeight}px` }}
                    className="w-3.5 rounded-t-[3px] bg-[var(--accent-primary)] sm:w-4"
                  />
                  <div
                    title={`Expenses: ${formatPkr(day.expensesPkr)}`}
                    style={{ height: `${expenseHeight}px` }}
                    className="w-3.5 rounded-t-[3px] bg-[var(--semantic-negative)] sm:w-4"
                  />
                </div>
              </div>
            );
          })}
        </div>
        <div className="mt-2 grid grid-cols-7 gap-3 text-center">
          {data.map((day) => (
            <div key={day.dateLabel} className="space-y-0.5">
              <p className="text-[11px] font-medium text-[var(--text-muted)]">
                {day.dateLabel}
              </p>
              <p className="truncate text-[10px] font-semibold text-[var(--text-primary)] tabular-nums">
                {day.salesPkr > 0 ? formatPkr(day.salesPkr) : "—"}
              </p>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

export function PaymentModeDonut({ breakdown }: { breakdown: PaymentModeBreakdown }) {
  const total =
    breakdown.cashPkr + breakdown.raastBankPkr + breakdown.udhaarPkr;

  const segments = [
    {
      label: "Cash",
      value: breakdown.cashPkr,
      color: "var(--accent-primary)",
    },
    {
      label: "Raast / Bank",
      value: breakdown.raastBankPkr,
      color: "var(--semantic-positive)",
    },
    {
      label: "Udhaar",
      value: breakdown.udhaarPkr,
      color: "var(--semantic-warning)",
    },
  ];

  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  let offsetAcc = 0;

  return (
    <Card>
      <CardHeader>
        <div>
          <CardTitle>Payment Mode Split</CardTitle>
          <CardDescription>This month&apos;s inflow &amp; credit mix</CardDescription>
        </div>
      </CardHeader>
      <CardContent className="flex flex-col items-center gap-5">
        <div className="relative flex h-36 w-36 items-center justify-center">
          <svg viewBox="0 0 136 136" className="h-36 w-36 -rotate-90">
            <circle
              cx="68"
              cy="68"
              r={radius}
              fill="none"
              stroke="var(--border-default)"
              strokeWidth="16"
            />
            {total > 0
              ? segments.map((seg) => {
                  const dash = (seg.value / total) * circumference;
                  const dashOffset = -offsetAcc;
                  offsetAcc += dash;
                  if (dash <= 0) return null;
                  return (
                    <circle
                      key={seg.label}
                      cx="68"
                      cy="68"
                      r={radius}
                      fill="none"
                      stroke={seg.color}
                      strokeWidth="16"
                      strokeDasharray={`${dash} ${circumference - dash}`}
                      strokeDashoffset={dashOffset}
                    />
                  );
                })
              : null}
          </svg>
          <div className="absolute text-center">
            <p className="text-[10px] font-medium uppercase text-[var(--text-muted)]">
              Total
            </p>
            <p className="text-xs font-bold text-[var(--text-primary)] tabular-nums">
              {formatPkr(total)}
            </p>
          </div>
        </div>

        <div className="w-full space-y-2 border-t border-[var(--border-default)] pt-3">
          {segments.map((seg) => {
            const pct = total > 0 ? Math.round((seg.value / total) * 100) : 0;
            return (
              <div
                key={seg.label}
                className="flex items-center justify-between text-xs"
              >
                <span className="inline-flex items-center gap-2 text-[var(--text-primary)]">
                  <span
                    className="inline-block h-2.5 w-2.5 rounded-[2px]"
                    style={{ backgroundColor: seg.color }}
                  />
                  <span>{seg.label}</span>
                </span>
                <span className="font-semibold text-[var(--text-primary)] tabular-nums">
                  {formatPkr(seg.value)} ({pct}%)
                </span>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
