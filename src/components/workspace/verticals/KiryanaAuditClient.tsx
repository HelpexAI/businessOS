"use client";

import React, { useMemo, useState } from "react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Input,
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
import { useAutoDismissState } from "@/hooks/useAutoDismissState";

interface AuditItemRow {
  id: string;
  name: string;
  unit: string;
  systemQty: number;
  costPrice: number;
}

interface StockAuditDTO {
  id: string;
  auditTitle: string;
  status: string;
  totalItemsChecked: number;
  discrepancyCount: number;
  varianceValuePkr: number;
  auditedAt: string;
}

export function KiryanaAuditClient({
  workspaceId,
  items,
  initialAudits,
}: {
  workspaceId: string;
  items: AuditItemRow[];
  initialAudits: StockAuditDTO[];
}) {
  const [audits, setAudits] = useSyncedState<StockAuditDTO[]>(initialAudits);
  const [auditTitle, setAuditTitle] = useState(
    `Shelf Audit ${new Date().toISOString().slice(0, 10)}`
  );
  const [physicalByItem, setPhysicalByItem] = useState<Record<string, string>>(() =>
    Object.fromEntries(items.map((i) => [i.id, String(i.systemQty)]))
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useAutoDismissState(null, 4500);

  const liveVariance = useMemo(() => {
    let discrepancies = 0;
    let valuePkr = 0;
    for (const item of items) {
      const physical = Number(physicalByItem[item.id] ?? item.systemQty);
      const diff = physical - item.systemQty;
      if (Math.abs(diff) > 0.0001) discrepancies += 1;
      valuePkr += diff * item.costPrice;
    }
    return { discrepancies, valuePkr };
  }, [items, physicalByItem]);

  const handleSaveAudit = async () => {
    setError(null);
    setSaving(true);
    try {
      const res = await fetch(`/api/workspaces/${workspaceId}/audit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          auditTitle,
          counts: items.map((i) => ({
            inventoryItemId: i.id,
            physicalQty: Number(physicalByItem[i.id] ?? i.systemQty),
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Unable to save stock audit.");
        return;
      }
      setAudits((prev) => [data.audit, ...prev]);
    } catch {
      setError("Network error while saving stock audit.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[var(--text-primary)]">
            Stock Audit
          </h1>
          <p className="text-xs text-[var(--text-muted)]">
            Compare physical shelf counts against system stock and calculate PKR variance.
          </p>
        </div>

        <Button onClick={handleSaveAudit} disabled={saving || items.length === 0}>
          {saving ? "Saving..." : "Save Audit"}
        </Button>
      </div>

      {error ? (
        <div className="rounded-[8px] border border-[var(--semantic-negative)] bg-[var(--semantic-negative-soft)] px-3 py-2 text-xs text-[var(--semantic-negative)]">
          {error}
        </div>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>Active Count Sheet</CardTitle>
          <div className="flex items-center gap-2 text-xs">
            <Badge tone={liveVariance.discrepancies > 0 ? "warning" : "positive"}>
              {liveVariance.discrepancies} discrepancies
            </Badge>
            <Badge
              tone={liveVariance.valuePkr >= 0 ? "positive" : "negative"}
              className="tabular-nums"
            >
              Variance: {formatPkr(liveVariance.valuePkr)}
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <Input
            label="Audit Title"
            value={auditTitle}
            onChange={(e) => setAuditTitle(e.target.value)}
          />

          <div className="overflow-x-auto rounded-[8px] border border-[var(--border-default)]">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Item Name</TableHead>
                  <TableHead>Unit</TableHead>
                  <TableHead numeric>System Qty</TableHead>
                  <TableHead numeric>Physical Count</TableHead>
                  <TableHead numeric>Variance Qty</TableHead>
                  <TableHead numeric>Variance Value</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center text-xs text-[var(--text-muted)]">
                      Add inventory items first to perform a stock audit.
                    </TableCell>
                  </TableRow>
                ) : (
                  items.map((item) => {
                    const physical = Number(physicalByItem[item.id] ?? item.systemQty);
                    const diff = physical - item.systemQty;
                    const diffPkr = diff * item.costPrice;
                    return (
                      <TableRow key={item.id}>
                        <TableCell className="font-semibold">{item.name}</TableCell>
                        <TableCell className="text-xs text-[var(--text-muted)]">
                          {item.unit}
                        </TableCell>
                        <TableCell numeric>{item.systemQty}</TableCell>
                        <TableCell numeric>
                          <input
                            type="number"
                            min="0"
                            step="0.001"
                            value={physicalByItem[item.id] ?? ""}
                            onChange={(e) =>
                              setPhysicalByItem((prev) => ({
                                ...prev,
                                [item.id]: e.target.value,
                              }))
                            }
                            className="h-7 w-24 rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-card)] px-2 text-right text-xs tabular-nums focus:border-[var(--accent-primary)] focus:outline-none"
                          />
                        </TableCell>
                        <TableCell
                          numeric
                          className={
                            diff === 0
                              ? "text-[var(--text-muted)]"
                              : diff > 0
                                ? "text-[var(--semantic-positive)]"
                                : "text-[var(--semantic-negative)]"
                          }
                        >
                          {diff > 0 ? `+${diff}` : diff}
                        </TableCell>
                        <TableCell numeric>{formatPkr(diffPkr)}</TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      <div className="space-y-2">
        <h2 className="text-sm font-semibold">Saved Audits</h2>
        <TableContainer>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Date</TableHead>
                <TableHead>Audit Title</TableHead>
                <TableHead numeric>Items Checked</TableHead>
                <TableHead numeric>Discrepancies</TableHead>
                <TableHead numeric>Variance Value</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {audits.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center text-xs text-[var(--text-muted)]">
                    No saved audits yet.
                  </TableCell>
                </TableRow>
              ) : (
                audits.map((a) => (
                  <TableRow key={a.id}>
                    <TableCell className="text-xs text-[var(--text-muted)] tabular-nums">
                      {new Date(a.auditedAt).toLocaleDateString("en-PK")}
                    </TableCell>
                    <TableCell className="font-semibold">{a.auditTitle}</TableCell>
                    <TableCell numeric>{a.totalItemsChecked}</TableCell>
                    <TableCell numeric>{a.discrepancyCount}</TableCell>
                    <TableCell numeric>{formatPkr(a.varianceValuePkr)}</TableCell>
                    <TableCell>
                      <Badge
                        tone={a.status === "COMPLETED" ? "positive" : "warning"}
                      >
                        {a.status}
                      </Badge>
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
