"use client";

import React, { useState } from "react";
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

interface ItemOption {
  id: string;
  name: string;
  stockQty: number;
  costPrice: number;
  salePrice: number;
}

interface AdjustmentDTO {
  id: string;
  itemName: string;
  reason: string;
  quantityDelta: number;
  previousStock: number;
  newStock: number;
  notes: string | null;
  adjustedBy: string | null;
  createdAt: string;
}

export function KiryanaAdjustmentsClient({
  workspaceId,
  initialItems,
  initialAdjustments,
}: {
  workspaceId: string;
  initialItems: ItemOption[];
  initialAdjustments: AdjustmentDTO[];
}) {
  const [items, setItems] = useSyncedState<ItemOption[]>(initialItems);
  const [adjustments, setAdjustments] = useSyncedState<AdjustmentDTO[]>(initialAdjustments);

  const [itemId, setItemId] = useState(initialItems[0]?.id ?? "");
  const [reason, setReason] = useState("RATE_UPDATE");
  const [qtyDelta, setQtyDelta] = useState("0");
  const [newSalePrice, setNewSalePrice] = useState("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useAutoDismissState(null, 4500);
  const [saving, setSaving] = useState(false);

  const selectedItem = items.find((i) => i.id === itemId);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!itemId) return;
    setError(null);
    setSaving(true);
    try {
      const res = await fetch(`/api/workspaces/${workspaceId}/adjustments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          inventoryItemId: itemId,
          reason,
          quantityDelta: Number(qtyDelta || 0),
          newSalePrice: newSalePrice !== "" ? Number(newSalePrice) : undefined,
          notes,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Unable to save adjustment.");
        return;
      }
      setAdjustments((prev) => [data.adjustment, ...prev]);
      setItems((prev) =>
        prev.map((it) =>
          it.id === itemId
            ? {
                ...it,
                stockQty: data.adjustment.newStock,
                salePrice: newSalePrice !== "" ? Number(newSalePrice) : it.salePrice,
              }
            : it
        )
      );
      setQtyDelta("0");
      setNewSalePrice("");
      setNotes("");
    } catch {
      setError("Network error while saving adjustment.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-[var(--text-primary)]">
          Stock Adjustments
        </h1>
        <p className="text-xs text-[var(--text-muted)]">
          Atomic rate updates, damaged/expired write-offs, and opening stock corrections.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>New Stock / Rate Adjustment</CardTitle>
          {selectedItem ? (
            <Badge tone="default" className="tabular-nums">
              Current: {selectedItem.stockQty} units • {formatPkr(selectedItem.salePrice)}
            </Badge>
          ) : null}
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-3">
            {error ? (
              <div className="rounded-[8px] border border-[var(--semantic-negative)] bg-[var(--semantic-negative-soft)] px-3 py-2 text-xs text-[var(--semantic-negative)]">
                {error}
              </div>
            ) : null}

            <div className="grid gap-3 sm:grid-cols-12">
              <div className="sm:col-span-3">
                <Select
                  label="Item"
                  value={itemId}
                  onChange={(e) => setItemId(e.target.value)}
                >
                  {items.map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.name}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="sm:col-span-3">
                <Select
                  label="Reason"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                >
                  <option value="RATE_UPDATE">Rate Update</option>
                  <option value="DAMAGE">Damaged Stock</option>
                  <option value="EXPIRED">Expired Stock</option>
                  <option value="OPENING_STOCK">Opening Correction</option>
                  <option value="COUNT_CORRECTION">Count Correction</option>
                  <option value="SPOILAGE">Spoilage</option>
                </Select>
              </div>
              <div className="sm:col-span-2">
                <Input
                  label="Qty Delta (+/-)"
                  type="number"
                  step="0.001"
                  value={qtyDelta}
                  onChange={(e) => setQtyDelta(e.target.value)}
                />
              </div>
              <div className="sm:col-span-2">
                <Input
                  label="New Sale Rate"
                  type="number"
                  min="0"
                  placeholder="Optional"
                  value={newSalePrice}
                  onChange={(e) => setNewSalePrice(e.target.value)}
                />
              </div>
              <div className="flex items-end sm:col-span-2">
                <Button type="submit" fullWidth disabled={saving || items.length === 0}>
                  {saving ? "Applying..." : "Apply"}
                </Button>
              </div>
            </div>

            <Input
              label="Notes"
              placeholder="Optional reason or reference..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </form>
        </CardContent>
      </Card>

      <TableContainer>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Date</TableHead>
              <TableHead>Item</TableHead>
              <TableHead>Reason</TableHead>
              <TableHead numeric>Previous</TableHead>
              <TableHead numeric>Delta</TableHead>
              <TableHead numeric>New Stock</TableHead>
              <TableHead>By</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {adjustments.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="text-center text-xs text-[var(--text-muted)]">
                  No stock adjustments logged yet.
                </TableCell>
              </TableRow>
            ) : (
              adjustments.map((adj) => (
                <TableRow key={adj.id}>
                  <TableCell className="text-xs text-[var(--text-muted)] tabular-nums">
                    {new Date(adj.createdAt).toLocaleDateString("en-PK")}
                  </TableCell>
                  <TableCell className="font-semibold">{adj.itemName}</TableCell>
                  <TableCell>
                    <Badge tone="default">{adj.reason}</Badge>
                  </TableCell>
                  <TableCell numeric>{adj.previousStock}</TableCell>
                  <TableCell
                    numeric
                    className={
                      adj.quantityDelta >= 0
                        ? "text-[var(--semantic-positive)]"
                        : "text-[var(--semantic-negative)]"
                    }
                  >
                    {adj.quantityDelta >= 0 ? `+${adj.quantityDelta}` : adj.quantityDelta}
                  </TableCell>
                  <TableCell numeric>{adj.newStock}</TableCell>
                  <TableCell className="text-xs text-[var(--text-muted)]">
                    {adj.adjustedBy ?? "Staff"}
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
