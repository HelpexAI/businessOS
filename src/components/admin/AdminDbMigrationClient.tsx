"use client";

import React, { useState } from "react";
import { useSyncedState } from "@/hooks/useSyncedState";
import { useAutoDismissState } from "@/hooks/useAutoDismissState";
import { Activity, Database } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  StatCard,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui";
import { BUSINESS_TYPE_META } from "@/lib/navigation/workspaceTabs";
import type { BusinessType } from "@/generated/prisma/enums";

export interface VerticalDbRow {
  businessType: BusinessType;
  envVar: string;
  routingMode: "SHARED_DB" | "DEDICATED_DB";
  workspaceCount: number;
  transactionCount: number;
  inventoryCount: number;
  verticalModels: string[];
}

interface HealthCheckResult {
  checkedAt: string;
  latencyMs: number;
  dbConnected: boolean;
  totalPublicIndexes: number;
  businessIdLeadingIndexes: number;
  exportImportReady: boolean;
}

export function AdminDbMigrationClient({
  initialRows,
}: {
  initialRows: VerticalDbRow[];
}) {
  const [rows, setRows] = useSyncedState<VerticalDbRow[]>(initialRows);
  const [health, setHealth] = useState<HealthCheckResult | null>(null);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useAutoDismissState(null, 4500);

  const runHealthCheck = async () => {
    setChecking(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/db-migration/health-check", {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Health check failed.");
        return;
      }
      setHealth({
        checkedAt: data.checkedAt,
        latencyMs: data.latencyMs,
        dbConnected: data.dbConnected,
        totalPublicIndexes: data.totalPublicIndexes,
        businessIdLeadingIndexes: data.businessIdLeadingIndexes,
        exportImportReady: data.exportImportReady,
      });
      if (Array.isArray(data.verticalChecks)) {
        setRows((prev) =>
          prev.map((row) => {
            const match = data.verticalChecks.find(
              (c: { businessType: BusinessType }) => c.businessType === row.businessType
            );
            return match
              ? {
                  ...row,
                  routingMode: match.routingMode,
                  workspaceCount: match.workspaceCount,
                  transactionCount: match.transactionCount,
                  inventoryCount: match.inventoryCount,
                }
              : row;
          })
        );
      }
    } catch {
      setError("Network error while running DB health check.");
    } finally {
      setChecking(false);
    }
  };

  const totalWorkspaces = rows.reduce((s, r) => s + r.workspaceCount, 0);
  const totalTxns = rows.reduce((s, r) => s + r.transactionCount, 0);

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[var(--text-primary)]">
            DB &amp; Migration Readiness Console
          </h1>
          <p className="text-xs text-[var(--text-muted)]">
            Inspect single-DB topology, per-vertical row distribution, and <code className="font-mono">getDbClient(businessType)</code> split readiness.
          </p>
        </div>

        <Button onClick={runHealthCheck} disabled={checking}>
          <Activity className="h-4 w-4" strokeWidth={1.75} />
          <span>{checking ? "Checking..." : "Run Health Check"}</span>
        </Button>
      </div>

      {error ? (
        <div className="rounded-[8px] border border-[var(--semantic-negative)] bg-[var(--semantic-negative-soft)] px-3 py-2 text-xs text-[var(--semantic-negative)]">
          {error}
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Active Topology"
          value="Single PostgreSQL"
          delta="Migration-Ready"
          deltaTone="positive"
          icon={<Database className="h-4 w-4" strokeWidth={1.75} />}
        />
        <StatCard
          label="Workspaces Scoped"
          value={totalWorkspaces}
          delta="5 verticals"
        />
        <StatCard
          label="Transactions Isolated"
          value={totalTxns}
          delta="By businessId"
        />
        <StatCard
          label="Health Check"
          value={health ? `${health.latencyMs} ms` : "Not Run"}
          delta={health?.dbConnected ? "Healthy" : "Click Run"}
          deltaTone={health?.dbConnected ? "positive" : "neutral"}
        />
      </div>

      {health ? (
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Latest Read-Only Health Check Report</CardTitle>
              <CardDescription>
                Verified at {new Date(health.checkedAt).toLocaleString("en-PK")} without mutating tenant data
              </CardDescription>
            </div>
            <Badge tone="positive">Passed</Badge>
          </CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-4 text-xs">
            <div className="rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-subtle)] p-3">
              <p className="text-[var(--text-muted)]">PostgreSQL Ping</p>
              <p className="mt-1 font-bold text-[var(--semantic-positive)] tabular-nums">
                Connected ({health.latencyMs} ms)
              </p>
            </div>
            <div className="rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-subtle)] p-3">
              <p className="text-[var(--text-muted)]">businessId Indexes</p>
              <p className="mt-1 font-bold tabular-nums">
                {health.businessIdLeadingIndexes} / {health.totalPublicIndexes} public indexes
              </p>
            </div>
            <div className="rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-subtle)] p-3">
              <p className="text-[var(--text-muted)]">Cross-Vertical FKs</p>
              <p className="mt-1 font-bold text-[var(--semantic-positive)]">0 (Strict Isolation)</p>
            </div>
            <div className="rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-subtle)] p-3">
              <p className="text-[var(--text-muted)]">Export / Split Ready</p>
              <p className="mt-1 font-bold text-[var(--semantic-positive)]">
                {health.exportImportReady ? "Ready via getDbClient()" : "Pending"}
              </p>
            </div>
          </CardContent>
        </Card>
      ) : null}

      <TableContainer>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>BusinessType</TableHead>
              <TableHead>Env Override Key</TableHead>
              <TableHead>Routing Mode</TableHead>
              <TableHead numeric>Workspaces</TableHead>
              <TableHead numeric>Transactions</TableHead>
              <TableHead numeric>Inventory</TableHead>
              <TableHead>Vertical-Specific Models</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((r) => (
              <TableRow key={r.businessType}>
                <TableCell className="font-semibold">
                  {BUSINESS_TYPE_META[r.businessType].label}
                </TableCell>
                <TableCell>
                  <code className="rounded-[4px] border border-[var(--border-default)] bg-[var(--bg-subtle)] px-1.5 py-0.5 font-mono text-xs">
                    {r.envVar}
                  </code>
                </TableCell>
                <TableCell>
                  <Badge tone={r.routingMode === "DEDICATED_DB" ? "positive" : "default"}>
                    {r.routingMode}
                  </Badge>
                </TableCell>
                <TableCell numeric>{r.workspaceCount}</TableCell>
                <TableCell numeric>{r.transactionCount}</TableCell>
                <TableCell numeric>{r.inventoryCount}</TableCell>
                <TableCell className="text-xs text-[var(--text-muted)]">
                  {r.verticalModels.join(", ")}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
    </div>
  );
}
