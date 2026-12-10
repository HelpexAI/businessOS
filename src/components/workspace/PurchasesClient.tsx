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
import { useAutoDismissState } from "@/hooks/useAutoDismissState";

export interface PurchaseItemDTO {
  inventoryItemId: string;
  itemName: string;
  quantity: number;
  unitCost: number;
}

export interface PurchaseDTO {
  id: string;
  billNo: string;
  status: string;
  partyId: string;
  vendorName: string;
  grandTotal: number;
  paidAmount: number;
  balancePayable: number;
  purchasedAt: string;
  itemCount: number;
  notes: string | null;
  items: PurchaseItemDTO[];
}

interface VendorOption {
  id: string;
  name: string;
}

interface InventoryOption {
  id: string;
  name: string;
  costPrice: number;
}

export function PurchasesClient({
  workspaceId,
  initialPurchases,
  initialVendors,
  inventoryItems,
}: {
  workspaceId: string;
  initialPurchases: PurchaseDTO[];
  initialVendors: VendorOption[];
  inventoryItems: InventoryOption[];
}) {
  const router = useRouter();
  const [purchases, setPurchases] = useSyncedState<PurchaseDTO[]>(initialPurchases);
  const [vendors, setVendors] = useSyncedState<VendorOption[]>(initialVendors);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingPurchase, setEditingPurchase] = useState<PurchaseDTO | null>(null);

  const [partyId, setPartyId] = useState(initialVendors[0]?.id ?? "");
  const [paidNowStr, setPaidNowStr] = useState("0");
  const [account, setAccount] = useState<"CASH" | "RAAST_BANK" | "EASYPAISA_JAZZCASH">(
    "CASH"
  );
  const [notes, setNotes] = useState("");
  const [lines, setLines] = useState<PurchaseItemDTO[]>([
    { inventoryItemId: "", itemName: "", quantity: 1, unitCost: 0 },
  ]);

  // Pay Purchase modal
  const [payingPurchase, setPayingPurchase] = useState<PurchaseDTO | null>(null);
  const [payAmountStr, setPayAmountStr] = useState("");
  const [payAccount, setPayAccount] = useState<"CASH" | "RAAST_BANK" | "EASYPAISA_JAZZCASH">(
    "CASH"
  );
  const [payError, setPayError] = useState<string | null>(null);

  const [addingVendor, setAddingVendor] = useState(false);
  const [newVendorName, setNewVendorName] = useState("");
  const [error, setError] = useAutoDismissState(null, 4500);
  const [actionError, setActionError] = useAutoDismissState(null, 4500);
  const [notice, setNotice] = useAutoDismissState(null, 3500);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const grandTotal = useMemo(
    () => lines.reduce((sum, l) => sum + l.quantity * l.unitCost, 0),
    [lines]
  );

  const openCreateModal = () => {
    setEditingPurchase(null);
    setPartyId(vendors[0]?.id ?? "");
    setPaidNowStr("0");
    setAccount("CASH");
    setNotes("");
    setLines([{ inventoryItemId: "", itemName: "", quantity: 1, unitCost: 0 }]);
    setError(null);
    setModalOpen(true);
  };

  const openEditModal = (purchase: PurchaseDTO) => {
    setEditingPurchase(purchase);
    setPartyId(purchase.partyId || vendors[0]?.id || "");
    setPaidNowStr(String(purchase.paidAmount));
    setAccount("CASH");
    setNotes(purchase.notes ?? "");
    setLines(
      purchase.items.length > 0
        ? purchase.items.map((item) => ({ ...item }))
        : [{ inventoryItemId: "", itemName: "", quantity: 1, unitCost: 0 }]
    );
    setError(null);
    setModalOpen(true);
  };

  const handleInventoryPick = (idx: number, itemId: string) => {
    const found = inventoryItems.find((i) => i.id === itemId);
    setLines((prev) =>
      prev.map((l, i) =>
        i === idx
          ? found
            ? { ...l, inventoryItemId: found.id, itemName: found.name, unitCost: found.costPrice }
            : { ...l, inventoryItemId: "" }
          : l
      )
    );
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

  const reloadPurchases = async () => {
    const listRes = await fetch(`/api/workspaces/${workspaceId}/purchases`);
    if (listRes.ok) {
      const listData = await listRes.json();
      setPurchases(listData.purchases ?? []);
    }
    router.refresh();
  };

  const handleSavePurchase = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!partyId) {
      setError("Select or add a vendor.");
      return;
    }
    const validLines = lines.filter((l) => l.itemName.trim() && l.quantity > 0);
    if (validLines.length === 0) {
      setError("Add at least one purchase item.");
      return;
    }

    setSaving(true);
    try {
      const endpoint = editingPurchase
        ? `/api/workspaces/${workspaceId}/purchases/${editingPurchase.id}`
        : `/api/workspaces/${workspaceId}/purchases`;
      const method = editingPurchase ? "PATCH" : "POST";

      const res = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          partyId,
          paidNowPkr: Number(paidNowStr || 0),
          account,
          notes,
          items: validLines.map((l) => ({
            inventoryItemId: l.inventoryItemId || null,
            itemName: l.itemName.trim(),
            quantity: l.quantity,
            unitCost: l.unitCost,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Unable to save purchase.");
        return;
      }

      await reloadPurchases();
      setModalOpen(false);
      setEditingPurchase(null);
    } catch {
      setError("Network error while saving purchase.");
    } finally {
      setSaving(false);
    }
  };

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payingPurchase) return;
    setPayError(null);
    setSaving(true);
    try {
      const res = await fetch(
        `/api/workspaces/${workspaceId}/purchases/${payingPurchase.id}/pay`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            amountPkr: Number(payAmountStr || 0),
            account: payAccount,
          }),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        setPayError(data.error ?? "Unable to record vendor payment.");
        return;
      }
      await reloadPurchases();
      setPayingPurchase(null);
    } catch {
      setPayError("Network error while recording payment.");
    } finally {
      setSaving(false);
    }
  };

  const handleDeletePurchase = async (purchase: PurchaseDTO) => {
    setActionError(null);
    setNotice(null);
    setDeletingId(purchase.id);
    try {
      const res = await fetch(
        `/api/workspaces/${workspaceId}/purchases/${purchase.id}`,
        { method: "DELETE" }
      );
      const data = await res.json();
      if (!res.ok) {
        setActionError(data.error ?? "Unable to delete purchase bill.");
        return;
      }
      setPurchases((prev) => prev.filter((item) => item.id !== purchase.id));
      setNotice(`Purchase bill ${purchase.billNo} removed.`);
      router.refresh();
    } catch {
      setActionError("Network error while deleting purchase bill.");
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[var(--text-primary)]">
            Purchases &amp; Vendors
          </h1>
          <p className="text-xs text-[var(--text-muted)]">
            Every purchase updates or creates Inventory stock automatically, logs vendor payables, and records OUT transactions when paid.
          </p>
        </div>

        <Button onClick={openCreateModal}>
          <Plus className="h-4 w-4" strokeWidth={2} />
          <span>+ New Purchase</span>
        </Button>
      </div>

      {actionError ? (
        <div className="rounded-[8px] border border-[var(--semantic-negative)] bg-[var(--semantic-negative-soft)] px-3 py-2 text-xs font-medium text-[var(--semantic-negative)]">
          {actionError}
        </div>
      ) : null}
      {notice ? (
        <div className="rounded-[8px] border border-[var(--semantic-positive)] bg-[var(--semantic-positive-soft)] px-3 py-2 text-xs font-medium text-[var(--semantic-positive)]">
          {notice}
        </div>
      ) : null}

      <TableContainer>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Bill #</TableHead>
              <TableHead>Date</TableHead>
              <TableHead>Vendor</TableHead>
              <TableHead numeric>Items</TableHead>
              <TableHead numeric>Total</TableHead>
              <TableHead numeric>Paid</TableHead>
              <TableHead numeric>Vendor Payable</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {purchases.length === 0 ? (
              <TableRow>
                <TableCell colSpan={9} className="text-center text-xs text-[var(--text-muted)]">
                  No purchase bills recorded yet.
                </TableCell>
              </TableRow>
            ) : (
              purchases.map((p) => (
                <TableRow key={p.id}>
                  <TableCell className="font-semibold tabular-nums">{p.billNo}</TableCell>
                  <TableCell className="text-xs text-[var(--text-muted)] tabular-nums">
                    {new Date(p.purchasedAt).toLocaleDateString("en-PK")}
                  </TableCell>
                  <TableCell>{p.vendorName}</TableCell>
                  <TableCell numeric>{p.itemCount}</TableCell>
                  <TableCell numeric>{formatPkr(p.grandTotal)}</TableCell>
                  <TableCell numeric>{formatPkr(p.paidAmount)}</TableCell>
                  <TableCell numeric>{formatPkr(p.balancePayable)}</TableCell>
                  <TableCell>
                    <Badge tone={p.balancePayable === 0 ? "positive" : "warning"}>
                      {p.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="inline-flex items-center gap-1.5">
                      {p.balancePayable > 0 ? (
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => {
                            setPayingPurchase(p);
                            setPayAmountStr(String(p.balancePayable));
                            setPayError(null);
                          }}
                        >
                          Pay Vendor
                        </Button>
                      ) : null}
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => openEditModal(p)}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        <span>Edit</span>
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={deletingId === p.id}
                        onClick={() => void handleDeletePurchase(p)}
                        title="Delete Purchase Bill"
                      >
                        <Trash2 className="h-3.5 w-3.5 text-[var(--semantic-negative)]" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </TableContainer>

      {/* Create / Edit Purchase Modal */}
      {modalOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4">
          <Card className="max-h-[90vh] w-full max-w-2xl overflow-y-auto">
            <CardHeader>
              <CardTitle>
                {editingPurchase
                  ? `Edit Purchase Bill — ${editingPurchase.billNo}`
                  : "Record Purchase Bill"}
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
              <form onSubmit={handleSavePurchase} className="space-y-4">
                {error ? (
                  <div className="rounded-[8px] border border-[var(--semantic-negative)] bg-[var(--semantic-negative-soft)] px-3 py-2 text-xs text-[var(--semantic-negative)]">
                    {error}
                  </div>
                ) : null}

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold">Vendor</span>
                    <button
                      type="button"
                      onClick={() => setAddingVendor((v) => !v)}
                      className="text-xs font-semibold text-[var(--accent-primary)] hover:underline cursor-pointer"
                    >
                      + Add Vendor
                    </button>
                  </div>
                  <Select value={partyId} onChange={(e) => setPartyId(e.target.value)}>
                    <option value="">Select Vendor...</option>
                    {vendors.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.name}
                      </option>
                    ))}
                  </Select>
                  {addingVendor ? (
                    <div className="flex gap-2 rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-subtle)] p-2">
                      <Input
                        placeholder="Vendor name"
                        value={newVendorName}
                        onChange={(e) => setNewVendorName(e.target.value)}
                      />
                      <Button size="sm" onClick={handleAddVendor}>
                        Add
                      </Button>
                    </div>
                  ) : null}
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold">
                      Items (custom items are auto-added to Inventory)
                    </span>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() =>
                        setLines((prev) => [
                          ...prev,
                          { inventoryItemId: "", itemName: "", quantity: 1, unitCost: 0 },
                        ])
                      }
                    >
                      Add Row
                    </Button>
                  </div>

                  {lines.map((line, idx) => (
                    <div
                      key={idx}
                      className="grid gap-2 rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-subtle)] p-2.5 sm:grid-cols-12"
                    >
                      <div className="sm:col-span-4">
                        <Select
                          value={line.inventoryItemId}
                          onChange={(e) => handleInventoryPick(idx, e.target.value)}
                        >
                          <option value="">New / Custom Item</option>
                          {inventoryItems.map((i) => (
                            <option key={i.id} value={i.id}>
                              {i.name}
                            </option>
                          ))}
                        </Select>
                      </div>
                      <div className="sm:col-span-4">
                        <Input
                          placeholder="Item Name"
                          value={line.itemName}
                          onChange={(e) =>
                            setLines((prev) =>
                              prev.map((l, i) =>
                                i === idx ? { ...l, itemName: e.target.value } : l
                              )
                            )
                          }
                          required
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <Input
                          type="number"
                          min="0.001"
                          step="0.001"
                          placeholder="Qty"
                          value={line.quantity}
                          onChange={(e) =>
                            setLines((prev) =>
                              prev.map((l, i) =>
                                i === idx
                                  ? { ...l, quantity: Number(e.target.value || 0) }
                                  : l
                              )
                            )
                          }
                          required
                        />
                      </div>
                      <div className="flex items-center gap-1 sm:col-span-2">
                        <Input
                          type="number"
                          min="0"
                          step="0.01"
                          placeholder="Cost"
                          value={line.unitCost}
                          onChange={(e) =>
                            setLines((prev) =>
                              prev.map((l, i) =>
                                i === idx
                                  ? { ...l, unitCost: Number(e.target.value || 0) }
                                  : l
                              )
                            )
                          }
                          required
                        />
                        {lines.length > 1 ? (
                          <button
                            type="button"
                            onClick={() =>
                              setLines((prev) => prev.filter((_, i) => i !== idx))
                            }
                            className="text-[var(--text-muted)] hover:text-[var(--semantic-negative)] cursor-pointer"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        ) : null}
                      </div>
                    </div>
                  ))}
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold">Paid Now (Rs.)</span>
                      <button
                        type="button"
                        onClick={() => setPaidNowStr(String(grandTotal))}
                        className="text-[11px] font-semibold text-[var(--accent-primary)] hover:underline cursor-pointer"
                      >
                        Pay Full
                      </button>
                    </div>
                    <Input
                      type="number"
                      min="0"
                      value={paidNowStr}
                      onChange={(e) => setPaidNowStr(e.target.value)}
                      hint="Paid > 0 logs an OUT transaction"
                    />
                  </div>
                  <Select
                    label="Account"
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
                  <Input
                    label="Notes"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                  />
                </div>

                <div className="flex items-center justify-between rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-subtle)] p-3 text-xs">
                  <span>
                    Bill Total:{" "}
                    <strong className="tabular-nums">{formatPkr(grandTotal)}</strong>
                  </span>
                  <span>
                    Vendor Credit:{" "}
                    <strong className="tabular-nums">
                      {formatPkr(Math.max(0, grandTotal - Number(paidNowStr || 0)))}
                    </strong>
                  </span>
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <Button variant="secondary" onClick={() => setModalOpen(false)}>
                    Cancel
                  </Button>
                  <Button type="submit" disabled={saving}>
                    {saving
                      ? "Saving..."
                      : editingPurchase
                        ? "Update Purchase Bill"
                        : "Save Purchase Bill"}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      ) : null}

      {/* Pay Vendor Modal */}
      {payingPurchase ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4">
          <Card className="w-full max-w-md">
            <CardHeader>
              <CardTitle>Pay Vendor — {payingPurchase.billNo}</CardTitle>
              <button
                type="button"
                onClick={() => setPayingPurchase(null)}
                className="rounded-[6px] border border-[var(--border-default)] p-1 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleRecordPayment} className="space-y-4">
                {payError ? (
                  <div className="rounded-[8px] border border-[var(--semantic-negative)] bg-[var(--semantic-negative-soft)] px-3 py-2 text-xs text-[var(--semantic-negative)]">
                    {payError}
                  </div>
                ) : null}

                <div className="rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-subtle)] p-3 text-xs">
                  <div className="flex justify-between">
                    <span className="text-[var(--text-muted)]">Vendor</span>
                    <span className="font-semibold">{payingPurchase.vendorName}</span>
                  </div>
                  <div className="mt-1 flex justify-between">
                    <span className="text-[var(--text-muted)]">Payable Due</span>
                    <span className="font-bold tabular-nums">
                      {formatPkr(payingPurchase.balancePayable)}
                    </span>
                  </div>
                </div>

                <Input
                  label="Payment Amount (Rs.)"
                  type="number"
                  min="1"
                  max={payingPurchase.balancePayable}
                  value={payAmountStr}
                  onChange={(e) => setPayAmountStr(e.target.value)}
                  required
                />

                <Select
                  label="Account"
                  value={payAccount}
                  onChange={(e) =>
                    setPayAccount(
                      e.target.value as "CASH" | "RAAST_BANK" | "EASYPAISA_JAZZCASH"
                    )
                  }
                >
                  <option value="CASH">Cash</option>
                  <option value="RAAST_BANK">Raast / Bank</option>
                  <option value="EASYPAISA_JAZZCASH">EasyPaisa / JazzCash</option>
                </Select>

                <div className="flex justify-end gap-2 pt-2">
                  <Button variant="secondary" onClick={() => setPayingPurchase(null)}>
                    Cancel
                  </Button>
                  <Button type="submit" disabled={saving}>
                    {saving ? "Posting..." : "Confirm Payment"}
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
