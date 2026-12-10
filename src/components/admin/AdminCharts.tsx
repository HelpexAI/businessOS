"use client";

import React from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui";
import { formatPkr } from "@/lib/format";

export interface RevenueByVerticalPoint {
  label: string;
  mrrPkr: number;
  count: number;
}

export interface WorkspaceStatusMix {
  activePaid: number;
  freeTrial: number;
  suspendedOrDue: number;
}

export function RevenueByVerticalChart({
  data,
}: {
  data: RevenueByVerticalPoint[];
}) {
  const maxVal = Math.max(1, ...data.map((d) => d.mrrPkr));

  return (
    <Card className="lg:col-span-2">
      <CardHeader>
        <div>
          <CardTitle>Revenue by Business Type</CardTitle>
          <CardDescription>
            Active Monthly Recurring Revenue (PKR) across verticals
          </CardDescription>
        </div>
      </CardHeader>
      <CardContent>
        <div className="grid h-52 grid-cols-5 items-end gap-4 border-b border-[var(--border-default)] pb-2 pt-4">
          {data.map((item) => {
            const barHeight = Math.max(
              item.mrrPkr > 0 ? 8 : 3,
              Math.round((item.mrrPkr / maxVal) * 150)
            );
            return (
              <div
                key={item.label}
                className="flex h-full flex-col items-center justify-end gap-2"
              >
                <div
                  title={`${item.label}: ${formatPkr(item.mrrPkr)}`}
                  style={{ height: `${barHeight}px` }}
                  className="w-8 rounded-t-[4px] bg-[var(--accent-primary)] sm:w-10"
                />
              </div>
            );
          })}
        </div>
        <div className="mt-2 grid grid-cols-5 gap-4 text-center">
          {data.map((item) => (
            <div key={item.label} className="space-y-0.5">
              <p className="text-xs font-semibold text-[var(--text-primary)]">
                {item.label}
              </p>
              <p className="text-[11px] font-semibold text-[var(--accent-primary)] tabular-nums">
                {formatPkr(item.mrrPkr)}
              </p>
              <p className="text-[10px] text-[var(--text-muted)] tabular-nums">
                {item.count} ws
              </p>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

export function WorkspaceStatusDonut({ mix }: { mix: WorkspaceStatusMix }) {
  const total = mix.activePaid + mix.freeTrial + mix.suspendedOrDue;
  const segments = [
    { label: "Active Paid", value: mix.activePaid, color: "var(--semantic-positive)" },
    { label: "Free Trial", value: mix.freeTrial, color: "var(--accent-primary)" },
    { label: "Suspended / Due", value: mix.suspendedOrDue, color: "var(--semantic-negative)" },
  ];

  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  let offsetAcc = 0;

  return (
    <Card>
      <CardHeader>
        <div>
          <CardTitle>Workspace Status</CardTitle>
          <CardDescription>Platform subscription distribution</CardDescription>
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
            <p className="text-base font-bold text-[var(--text-primary)] tabular-nums">
              {total}
            </p>
          </div>
        </div>

        <div className="w-full space-y-2 border-t border-[var(--border-default)] pt-3">
          {segments.map((seg) => (
            <div key={seg.label} className="flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-2">
                <span
                  className="inline-block h-2.5 w-2.5 rounded-[2px]"
                  style={{ backgroundColor: seg.color }}
                />
                <span>{seg.label}</span>
              </span>
              <span className="font-semibold tabular-nums">{seg.value}</span>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
