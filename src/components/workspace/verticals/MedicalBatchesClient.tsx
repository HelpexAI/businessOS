"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Plus, Trash2, X } from "lucide-react";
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

interface MedicineBatchDTO {
  id: string;
  inventoryItemId: string;
  medicineName: string;
  partyId: string | null;
  vendorName: string | null;
  batchNumber: string;
  formulaName: string | null;
  manufacturer: string | null;
  expiryDate: string;
  receivedAt: string;
  quantityOnHand: number;
  purchaseRate: number;
  mrpRate: number;
  paidAmount: number;
  isNarcotic: boolean;
}

function getExpiryStatus(
  iso: string,
  nowMs: number
): {
  label: string;
  tone: "negative" | "warning" | "positive";
} {
  const days = Math.ceil((new Date(iso).getTime() - nowMs) / (1000 * 60 * 60 * 24));
  if (days <= 0) return { label: "Expired", tone: "negative" };
  if (days <= 30) return { label: `Expiring (${days}d)`, tone: "negative" };
  if (days <= 90) return { label: `Watch (${days}d)`, tone: "warning" };
  return { label: "Healthy", tone: "positive" };
}

export function MedicalBatchesClient({
  workspaceId,
  initialBatches,
  medicineItems,
  initialVendors,
}: {
  workspaceId: string;
  initialBatches: MedicineBatchDTO[];
  medicineItems: Array<{ id: string; name: string }>;
  initialVendors: Array<{ id: string; name: string }>;
}) {
  const router = useRouter();
  const [batches, setBatches] = useSyncedState<MedicineBatchDTO[]>(initialBatches);
  const [items, setItems] = useSyncedState<Array<{ id: string; name: string }>>(medicineItems);
  const [vendors, setVendors] = useSyncedState<Array<{ id: string; name: string }>>(initialVendors);
  const [nowMs] = useState(() => Date.now());
  const [filter, setFilter] = useState<"ALL" | "EXPIRED" | "SOON_30" | "SOON_90">("ALL");
  const [modalOpen, setModalOpen] = useState(false);
  const [editingBatch, setEditingBatch] = useState<MedicineBatchDTO | null>(null);

  const [inventoryItemId, setInventoryItemId] = useState("");
  const [medicineName, setMedicineName] = useState("");
  const [partyId, setPartyId] = useState("");
  const [batchNumber, setBatchNumber] = useState("");
  const [formulaName, setFormulaName] = useState("");
  const [manufacturer, setManufacturer] = useState("");
  const [expiryDate, setExpiryDate] = useState("");
  const [receivedAt, setReceivedAt] = useState(() => new Date().toISOString().slice(0, 10));
  const [qty, setQty] = useState("");
  const [purchaseRate, setPurchaseRate] = useState("");
  const [mrpRate, setMrpRate] = useState("");
  const [paidNowStr, setPaidNowStr] = useState("0");
  const [account, setAccount] = useState<"CASH" | "RAAST_BANK" | "EASYPAISA_JAZZCASH">(
    "CASH"
  );
  const [isNarcotic, setIsNarcotic] = useState(false);

  // Inline + Add Vendor
  const [addingVendor, setAddingVendor] = useState(false);
  const [newVendorName, setNewVendorName] = useState("");

  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const filtered = useMemo(() => {
    return batches.filter((b) => {
      const days = Math.ceil(
        (new Date(b.expiryDate).getTime() - nowMs) / (1000 * 60 * 60 * 24)
      );
      if (filter === "EXPIRED") return days <= 0;
      if (filter === "SOON_30") return days > 0 && days <= 30;
      if (filter === "SOON_90") return days > 0 && days <= 90;
      return true;
    });
  }, [batches, filter, nowMs]);

  const totalBatchCost = useMemo(
    () => Number(qty || 0) * Number(purchaseRate || 0),
    [qty, purchaseRate]
  );

  const openAddModal = () => {
    setEditingBatch(null);
    setInventoryItemId("");
    setMedicineName("");
    setPartyId(vendors[0]?.id ?? "");
    setBatchNumber("");
    setFormulaName("");
    setManufacturer("");
    setExpiryDate("");
    setReceivedAt(new Date().toISOString().slice(0, 10));
    setQty("");
    setPurchaseRate("");
    setMrpRate("");
    setPaidNowStr("0");
    setAccount("CASH");
    setIsNarcotic(false);
    setError(null);
    setModalOpen(true);
  };

  const openEditModal = (b: MedicineBatchDTO) => {
    setEditingBatch(b);
    setInventoryItemId(b.inventoryItemId);
    setMedicineName(b.medicineName);
    setPartyId(b.partyId ?? "");
    setBatchNumber(b.batchNumber);
    setFormulaName(b.formulaName ?? "");
    setManufacturer(b.manufacturer ?? "");
    setExpiryDate(b.expiryDate.slice(0, 10));
    setReceivedAt(b.receivedAt.slice(0, 10));
    setQty(String(b.quantityOnHand));
    setPurchaseRate(String(b.purchaseRate));
    setMrpRate(String(b.mrpRate));
    setPaidNowStr(String(b.paidAmount));
    setIsNarcotic(b.isNarcotic);
    setError(null);
    setModalOpen(true);
  };

  const handleAddVendor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newVendorName.trim()) return;
    const res = await fetch(`/api/workspaces/${workspaceId}/parties`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: newVendorName.trim(), partyType: "VENDOR" }),
    });
    const data = await res.json();
    if (res.ok && data.party) {
      setVendors((prev) => [...prev, data.party]);
      setPartyId(data.party.id);
      setNewVendorName("");
      setAddingVendor(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const isEdit = Boolean(editingBatch);
      const res = await fetch(`/api/workspaces/${workspaceId}/batches`, {
        method: isEdit ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          isEdit
            ? {
                id: editingBatch!.id,
                partyId: partyId || null,
                batchNumber,
                formulaName: formulaName || null,
                manufacturer: manufacturer || null,
                expiryDate,
                receivedAt,
                quantityOnHand: Number(qty || 0),
                purchaseRate: Number(purchaseRate || 0),
                mrpRate: Number(mrpRate || 0),
                isNarcotic,
              }
            : {
                inventoryItemId,
                medicineName:
                  items.find((m) => m.id === inventoryItemId)?.name ?? medicineName,
                partyId,
                batchNumber,
                formulaName,
                manufacturer,
                expiryDate,
                receivedAt,
                quantityOnHand: Number(qty || 0),
                purchaseRate: Number(purchaseRate || 0),
                mrpRate: Number(mrpRate || 0),
                paidNowPkr: Number(paidNowStr || 0),
                account,
                isNarcotic,
              }
        ),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Unable to save batch.");
        return;
      }

      if (isEdit) {
        setBatches((prev) =>
          prev
            .map((b) => (b.id === editingBatch!.id ? data.batch : b))
            .sort((a, b) => a.expiryDate.localeCompare(b.expiryDate))
        );
      } else {
        setBatches((prev) =>
          [...prev, data.batch].sort((a, b) => a.expiryDate.localeCompare(b.expiryDate))
        );
        if (
          data.batch?.inventoryItemId &&
          !items.some((i) => i.id === data.batch.inventoryItemId)
        ) {
          setItems((prev) => [
            ...prev,
            { id: data.batch.inventoryItemId, name: data.batch.medicineName },
          ]);
        }
      }

      setModalOpen(false);
      setEditingBatch(null);
      router.refresh();
    } catch {
      setError("Network error while saving batch.");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteBatch = async (batch: MedicineBatchDTO) => {
    setError(null);
    const res = await fetch(
      `/api/workspaces/${workspaceId}/batches?id=${encodeURIComponent(batch.id)}`,
      { method: "DELETE" }
    );
    if (!res.ok) {
      const data = await res.json();
      setError(data.error ?? "Unable to delete batch.");
      return;
    }
    setBatches((prev) => prev.filter((b) => b.id !== batch.id));
    router.refresh();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[var(--text-primary)]">
            Batches
          </h1>
          <p className="text-xs text-[var(--text-muted)]">
            Receive supplier medicine batches directly into Inventory, track vendor payables/payments, and monitor expiry dates.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Select
            value={filter}
            onChange={(e) =>
              setFilter(e.target.value as "ALL" | "EXPIRED" | "SOON_30" | "SOON_90")
            }
          >
            <option value="ALL">All Batches</option>
            <option value="EXPIRED">Expired</option>
            <option value="SOON_30">Expiring in 30 Days</option>
            <option value="SOON_90">Expiring in 90 Days</option>
          </Select>

          <Button onClick={openAddModal}>
            <Plus className="h-4 w-4" strokeWidth={2} />
            <span>+ Add Batch</span>
          </Button>
        </div>
      </div>

      {error && !modalOpen ? (
        <div className="rounded-[8px] border border-[var(--semantic-negative)] bg-[var(--semantic-negative-soft)] px-3 py-2 text-xs text-[var(--semantic-negative)]">
          {error}
        </div>
      ) : null}

      <TableContainer>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Batch #</TableHead>
              <TableHead>Medicine</TableHead>
              <TableHead>Vendor / Supplier</TableHead>
              <TableHead>Received</TableHead>
              <TableHead>Expiry Date</TableHead>
              <TableHead numeric>Qty</TableHead>
              <TableHead>Status</TableHead>
              <TableHead numeric>Sale Price (MRP)</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 ? (
              <TableRow>
                <TableCell colSpan={9} className="text-center text-xs text-[var(--text-muted)]">
                  No medicine batches found.
                </TableCell>
              </TableRow>
            ) : (
              filtered.map((b) => {
                const st = getExpiryStatus(b.expiryDate, nowMs);
                return (
                  <TableRow key={b.id}>
                    <TableCell className="font-mono text-xs font-semibold">
                      {b.batchNumber}
                    </TableCell>
                    <TableCell className="font-semibold">
                      {b.medicineName}
                      {b.isNarcotic ? (
                        <Badge tone="negative" className="ml-2">
                          Controlled
                        </Badge>
                      ) : null}
                    </TableCell>
                    <TableCell className="text-xs text-[var(--text-muted)]">
                      {b.vendorName ?? b.manufacturer ?? "—"}
                    </TableCell>
                    <TableCell className="text-xs text-[var(--text-muted)] tabular-nums">
                      {new Date(b.receivedAt).toLocaleDateString("en-PK")}
                    </TableCell>
                    <TableCell className="text-xs tabular-nums">
                      {new Date(b.expiryDate).toLocaleDateString("en-PK")}
                    </TableCell>
                    <TableCell numeric>{b.quantityOnHand}</TableCell>
                    <TableCell>
                      <Badge tone={st.tone}>{st.label}</Badge>
                    </TableCell>
                    <TableCell numeric>{formatPkr(b.mrpRate)}</TableCell>
                    <TableCell className="text-right">
                      <div className="inline-flex items-center gap-1">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => openEditModal(b)}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => void handleDeleteBatch(b)}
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

      {modalOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4">
          <Card className="max-h-[90vh] w-full max-w-lg overflow-y-auto">
            <CardHeader>
              <CardTitle>
                {editingBatch
                  ? `Edit Batch — ${editingBatch.medicineName}`
                  : "Register Medicine Batch"}
              </CardTitle>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-[6px] border border-[var(--border-default)] p-1 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSave} className="space-y-3">
                {error ? (
                  <div className="rounded-[8px] border border-[var(--semantic-negative)] bg-[var(--semantic-negative-soft)] px-3 py-2 text-xs text-[var(--semantic-negative)]">
                    {error}
                  </div>
                ) : null}

                {!editingBatch ? (
                  <>
                    <Select
                      label="Existing Medicine (or leave blank to auto-add to Inventory)"
                      value={inventoryItemId}
                      onChange={(e) => setInventoryItemId(e.target.value)}
                    >
                      <option value="">Create / Match by Medicine Name</option>
                      {items.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name}
                        </option>
                      ))}
                    </Select>

                    {!inventoryItemId ? (
                      <Input
                        label="Medicine Name"
                        placeholder="e.g. Panadol 500mg Tabs"
                        value={medicineName}
                        onChange={(e) => setMedicineName(e.target.value)}
                        required
                      />
                    ) : null}
                  </>
                ) : null}

                {/* Vendor / Supplier Selector + Inline Add */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold">Vendor / Distributor</span>
                    <button
                      type="button"
                      onClick={() => setAddingVendor((v) => !v)}
                      className="text-xs font-semibold text-[var(--accent-primary)] hover:underline cursor-pointer"
                    >
                      + Add Vendor
                    </button>
                  </div>
                  <Select value={partyId} onChange={(e) => setPartyId(e.target.value)}>
                    <option value="">No Vendor Linked</option>
                    {vendors.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.name}
                      </option>
                    ))}
                  </Select>
                  {addingVendor ? (
                    <div className="flex gap-2 rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-subtle)] p-2">
                      <Input
                        placeholder="Distributor / Vendor name"
                        value={newVendorName}
                        onChange={(e) => setNewVendorName(e.target.value)}
                      />
                      <Button size="sm" onClick={handleAddVendor}>
                        Add
                      </Button>
                    </div>
                  ) : null}
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <Input
                    label="Batch #"
                    placeholder="B-2026-88"
                    value={batchNumber}
                    onChange={(e) => setBatchNumber(e.target.value)}
                    required
                  />
                  <Input
                    label="Received Date"
                    type="date"
                    value={receivedAt}
                    onChange={(e) => setReceivedAt(e.target.value)}
                    required
                  />
                  <Input
                    label="Expiry Date"
                    type="date"
                    value={expiryDate}
                    onChange={(e) => setExpiryDate(e.target.value)}
                    required
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <Input
                    label="Formula / Salt"
                    placeholder="Paracetamol"
                    value={formulaName}
                    onChange={(e) => setFormulaName(e.target.value)}
                  />
                  <Input
                    label="Manufacturer"
                    placeholder="GSK"
                    value={manufacturer}
                    onChange={(e) => setManufacturer(e.target.value)}
                  />
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <Input
                    label="Quantity"
                    type="number"
                    min="0"
                    value={qty}
                    onChange={(e) => setQty(e.target.value)}
                    required
                  />
                  <Input
                    label="Purchase Rate"
                    type="number"
                    min="0"
                    value={purchaseRate}
                    onChange={(e) => setPurchaseRate(e.target.value)}
                    required
                  />
                  <Input
                    label="Sale MRP"
                    type="number"
                    min="0"
                    value={mrpRate}
                    onChange={(e) => setMrpRate(e.target.value)}
                    required
                  />
                </div>

                {!editingBatch ? (
                  <div className="grid grid-cols-2 gap-3 rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-subtle)] p-3">
                    <div className="space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold">Paid Now (Rs.)</span>
                        <button
                          type="button"
                          onClick={() => setPaidNowStr(String(totalBatchCost))}
                          className="text-[11px] font-semibold text-[var(--accent-primary)] hover:underline cursor-pointer"
                        >
                          Pay Full ({formatPkr(totalBatchCost)})
                        </button>
                      </div>
                      <Input
                        type="number"
                        min="0"
                        value={paidNowStr}
                        onChange={(e) => setPaidNowStr(e.target.value)}
                      />
                    </div>
                    <Select
                      label="Payment Account"
                      value={account}
                      onChange={(e) =>
                        setAccount(
                          e.target.value as "CASH" | "RAAST_BANK" | "EASYPAISA_JAZZCASH"
                        )
                      }
                    >
                      <option value="CASH">Cash</option>
                      <option value="RAAST_BANK">Raast / Bank</option>
                      <option value="EASYPAISA_JAZZCASH">EasyPaisa / JazzCash</option>
                    </Select>
                  </div>
                ) : null}

                <label className="flex items-center gap-2 text-xs text-[var(--text-primary)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isNarcotic}
                    onChange={(e) => setIsNarcotic(e.target.checked)}
                    className="h-4 w-4 accent-[var(--accent-primary)]"
                  />
                  <span>Regulated / Controlled substance (require dispensing log)</span>
                </label>

                <div className="flex justify-end gap-2 pt-2">
                  <Button variant="secondary" onClick={() => setModalOpen(false)}>
                    Cancel
                  </Button>
                  <Button type="submit" disabled={saving}>
                    {saving
                      ? "Saving..."
                      : editingBatch
                        ? "Update Batch"
                        : "Save Batch"}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      ) : null}
    </div>
  );
}
