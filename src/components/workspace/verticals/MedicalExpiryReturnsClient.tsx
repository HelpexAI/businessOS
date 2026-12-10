"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Input,
  Select,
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

interface BatchOption {
  id: string;
  batchNumber: string;
  medicineName: string;
  quantityOnHand: number;
}

interface ExpiryReturnDTO {
  id: string;
  batchNumber: string;
  medicineName: string;
  distributorName: string | null;
  quantity: number;
  claimAmount: number;
  status: string;
  stockDeducted?: boolean;
  returnedAt: string;
}

export function MedicalExpiryReturnsClient({
  workspaceId,
  batches: initialBatches,
  initialReturns,
}: {
  workspaceId: string;
  batches: BatchOption[];
  initialReturns: ExpiryReturnDTO[];
}) {
  const router = useRouter();
  const [batches, setBatches] = useSyncedState<BatchOption[]>(initialBatches);
  const [returns, setReturns] = useSyncedState<ExpiryReturnDTO[]>(initialReturns);
  const [batchId, setBatchId] = useState(initialBatches[0]?.id ?? "");
  const [distributorName, setDistributorName] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [claimAmount, setClaimAmount] = useState("");
  const [status, setStatus] = useState<
    "PENDING" | "SUBMITTED_TO_DISTRIBUTOR" | "CREDITED"
  >("SUBMITTED_TO_DISTRIBUTOR");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useAutoDismissState(null, 4500);

  const reload = async () => {
    const res = await fetch(`/api/workspaces/${workspaceId}/expiry-returns`);
    if (res.ok) {
      const data = await res.json();
      setReturns(data.returns ?? []);
      if (data.batches) {
        setBatches(data.batches);
      }
    }
    router.refresh();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const res = await fetch(`/api/workspaces/${workspaceId}/expiry-returns`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          medicineBatchId: batchId,
          distributorName,
          quantity: Number(quantity || 0),
          claimAmount: Number(claimAmount || 0),
          status,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Unable to log return claim.");
        return;
      }
      await reload();
      setDistributorName("");
      setClaimAmount("");
    } catch {
      setError("Network error while logging expiry return.");
    } finally {
      setSaving(false);
    }
  };

  const updateStatus = async (id: string, nextStatus: string) => {
    setError(null);
    const res = await fetch(`/api/workspaces/${workspaceId}/expiry-returns`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status: nextStatus }),
    });
    if (!res.ok) {
      const data = await res.json();
      setError(data.error ?? "Unable to update status.");
      return;
    }
    await reload();
  };

  const handleDeleteReturn = async (id: string) => {
    setError(null);
    const res = await fetch(
      `/api/workspaces/${workspaceId}/expiry-returns?id=${encodeURIComponent(id)}`,
      { method: "DELETE" }
    );
    if (!res.ok) {
      const data = await res.json();
      setError(data.error ?? "Unable to remove return entry.");
      return;
    }
    await reload();
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-[var(--text-primary)]">
          Expiry Returns
        </h1>
        <p className="text-xs text-[var(--text-muted)]">
          Filing or completing a return automatically subtracts expired stock from both Batch and Inventory. Rejecting restores stock.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>New Distributor Expiry Return</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="grid gap-3 sm:grid-cols-12">
            {error ? (
              <div className="sm:col-span-12 rounded-[8px] border border-[var(--semantic-negative)] bg-[var(--semantic-negative-soft)] px-3 py-2 text-xs text-[var(--semantic-negative)]">
                {error}
              </div>
            ) : null}

            <div className="sm:col-span-4">
              <Select
                label="Medicine Batch"
                value={batchId}
                onChange={(e) => setBatchId(e.target.value)}
              >
                {batches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.medicineName} ({b.batchNumber} • {b.quantityOnHand} left)
                  </option>
                ))}
              </Select>
            </div>
            <div className="sm:col-span-3">
              <Input
                label="Distributor"
                placeholder="Muller & Phipps"
                value={distributorName}
                onChange={(e) => setDistributorName(e.target.value)}
                required
              />
            </div>
            <div className="sm:col-span-1">
              <Input
                label="Qty"
                type="number"
                min="1"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                required
              />
            </div>
            <div className="sm:col-span-2">
              <Input
                label="Claim (Rs.)"
                type="number"
                min="0"
                value={claimAmount}
                onChange={(e) => setClaimAmount(e.target.value)}
                required
              />
            </div>
            <div className="sm:col-span-2">
              <Select
                label="Status"
                value={status}
                onChange={(e) =>
                  setStatus(
                    e.target.value as
                      | "PENDING"
                      | "SUBMITTED_TO_DISTRIBUTOR"
                      | "CREDITED"
                  )
                }
              >
                <option value="SUBMITTED_TO_DISTRIBUTOR">Returned (Subtract)</option>
                <option value="CREDITED">Completed (Subtract)</option>
                <option value="PENDING">Pending Draft</option>
              </Select>
            </div>
            <div className="sm:col-span-12 flex justify-end">
              <Button type="submit" disabled={saving || batches.length === 0}>
                {saving ? "Saving..." : "Submit Return"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <TableContainer>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Date</TableHead>
              <TableHead>Batch / Medicine</TableHead>
              <TableHead>Distributor</TableHead>
              <TableHead numeric>Qty</TableHead>
              <TableHead numeric>Claim Amount</TableHead>
              <TableHead>Inventory Sync</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Update</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {returns.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8} className="text-center text-xs text-[var(--text-muted)]">
                  No expiry returns filed yet.
                </TableCell>
              </TableRow>
            ) : (
              returns.map((r) => {
                const deducted =
                  r.stockDeducted ??
                  (r.status === "SUBMITTED_TO_DISTRIBUTOR" ||
                    r.status === "CREDITED");
                return (
                  <TableRow key={r.id}>
                    <TableCell className="text-xs text-[var(--text-muted)] tabular-nums">
                      {new Date(r.returnedAt).toLocaleDateString("en-PK")}
                    </TableCell>
                    <TableCell className="font-semibold">
                      {r.medicineName}{" "}
                      <span className="font-mono text-xs text-[var(--text-muted)]">
                        ({r.batchNumber})
                      </span>
                    </TableCell>
                    <TableCell>{r.distributorName ?? "—"}</TableCell>
                    <TableCell numeric>{r.quantity}</TableCell>
                    <TableCell numeric>{formatPkr(r.claimAmount)}</TableCell>
                    <TableCell>
                      <Badge tone={deducted ? "positive" : "default"}>
                        {deducted ? "Subtracted" : "Not Subtracted"}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Badge
                        tone={
                          r.status === "CREDITED"
                            ? "positive"
                            : r.status === "REJECTED"
                              ? "negative"
                              : "warning"
                        }
                      >
                        {r.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <select
                          value={r.status}
                          onChange={(e) => void updateStatus(r.id, e.target.value)}
                          className="h-7 rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-card)] px-2 text-xs"
                        >
                          <option value="PENDING">Pending (Hold)</option>
                          <option value="SUBMITTED_TO_DISTRIBUTOR">Returned</option>
                          <option value="CREDITED">Completed (Credited)</option>
                          <option value="REJECTED">Rejected (Restore)</option>
                        </select>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => void handleDeleteReturn(r.id)}
                        >
                          <Trash2 className="h-3.5 w-3.5 text-[var(--semantic-negative)]" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </TableContainer>
    </div>
  );
}
