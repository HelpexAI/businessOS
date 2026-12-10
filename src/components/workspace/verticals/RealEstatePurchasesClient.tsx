"use client";

import React, { useState } from "react";
import Link from "next/link";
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

export interface RealEstatePurchaseDTO {
  id: string;
  billNo: string;
  status: string;
  partyId: string;
  sellerName: string;
  grandTotal: number;
  paidAmount: number;
  balancePayable: number;
  purchasedAt: string;
  notes: string | null;
  propertyUnit: {
    id: string;
    projectName: string;
    unitCode: string;
    unitType: string;
    areaSize: string | null;
    salePrice: number | null;
    monthlyRent: number | null;
  } | null;
}

export function RealEstatePurchasesClient({
  workspaceId,
  initialPurchases,
  initialSellers,
}: {
  workspaceId: string;
  initialPurchases: RealEstatePurchaseDTO[];
  initialSellers: Array<{ id: string; name: string }>;
}) {
  const router = useRouter();
  const [purchases, setPurchases] =
    useSyncedState<RealEstatePurchaseDTO[]>(initialPurchases);
  const [sellers, setSellers] =
    useSyncedState<Array<{ id: string; name: string }>>(initialSellers);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingPurchase, setEditingPurchase] =
    useState<RealEstatePurchaseDTO | null>(null);

  const [partyId, setPartyId] = useState(initialSellers[0]?.id ?? "");
  const [projectName, setProjectName] = useState("");
  const [unitCode, setUnitCode] = useState("");
  const [unitType, setUnitType] = useState("PLOT");
  const [areaSize, setAreaSize] = useState("");
  const [purchasePrice, setPurchasePrice] = useState("");
  const [expectedSalePrice, setExpectedSalePrice] = useState("");
  const [expectedMonthlyRent, setExpectedMonthlyRent] = useState("");
  const [paidNowStr, setPaidNowStr] = useState("0");
  const [account, setAccount] = useState<
    "CASH" | "RAAST_BANK" | "EASYPAISA_JAZZCASH"
  >("CASH");
  const [notes, setNotes] = useState("");

  // Inline + Add Seller
  const [addingSeller, setAddingSeller] = useState(false);
  const [newSellerName, setNewSellerName] = useState("");

  // Pay Seller Modal
  const [payingPurchase, setPayingPurchase] =
    useState<RealEstatePurchaseDTO | null>(null);
  const [payAmountStr, setPayAmountStr] = useState("");
  const [payAccount, setPayAccount] = useState<
    "CASH" | "RAAST_BANK" | "EASYPAISA_JAZZCASH"
  >("CASH");
  const [payError, setPayError] = useAutoDismissState(null, 4500);

  const [error, setError] = useAutoDismissState(null, 4500);
  const [actionError, setActionError] = useAutoDismissState(null, 4500);
  const [notice, setNotice] = useAutoDismissState(null, 3500);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const reloadPurchases = async () => {
    const res = await fetch(`/api/workspaces/${workspaceId}/purchases`);
    if (res.ok) {
      const data = await res.json();
      setPurchases(
        (data.purchases ?? []).map(
          (p: {
            id: string;
            billNo: string;
            status: string;
            partyId: string | null;
            vendorName: string;
            grandTotal: number;
            paidAmount: number;
            balancePayable: number;
            purchasedAt: string;
            notes: string | null;
            propertyUnit?: RealEstatePurchaseDTO["propertyUnit"];
          }) => ({
            id: p.id,
            billNo: p.billNo,
            status: p.status,
            partyId: p.partyId ?? "",
            sellerName: p.vendorName,
            grandTotal: p.grandTotal,
            paidAmount: p.paidAmount,
            balancePayable: p.balancePayable,
            purchasedAt: p.purchasedAt,
            notes: p.notes,
            propertyUnit: p.propertyUnit ?? null,
          })
        )
      );
    }
    router.refresh();
  };

  const openCreateModal = () => {
    setEditingPurchase(null);
    setPartyId(sellers[0]?.id ?? "");
    setProjectName("");
    setUnitCode("");
    setUnitType("PLOT");
    setAreaSize("");
    setPurchasePrice("");
    setExpectedSalePrice("");
    setExpectedMonthlyRent("");
    setPaidNowStr("0");
    setAccount("CASH");
    setNotes("");
    setError(null);
    setModalOpen(true);
  };

  const openEditModal = (purchase: RealEstatePurchaseDTO) => {
    setEditingPurchase(purchase);
    setPartyId(purchase.partyId || sellers[0]?.id || "");
    setProjectName(purchase.propertyUnit?.projectName ?? "");
    setUnitCode(purchase.propertyUnit?.unitCode ?? "");
    setUnitType(purchase.propertyUnit?.unitType ?? "PLOT");
    setAreaSize(purchase.propertyUnit?.areaSize ?? "");
    setPurchasePrice(String(purchase.grandTotal));
    setExpectedSalePrice(
      purchase.propertyUnit?.salePrice != null
        ? String(purchase.propertyUnit.salePrice)
        : ""
    );
    setExpectedMonthlyRent(
      purchase.propertyUnit?.monthlyRent != null
        ? String(purchase.propertyUnit.monthlyRent)
        : ""
    );
    setPaidNowStr(String(purchase.paidAmount));
    setAccount("CASH");
    setNotes(purchase.notes ?? "");
    setError(null);
    setModalOpen(true);
  };

  const handleAddSeller = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSellerName.trim()) return;
    const res = await fetch(`/api/workspaces/${workspaceId}/parties`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: newSellerName.trim(),
        partyType: "SELLER",
      }),
    });
    const data = await res.json();
    if (res.ok && data.party) {
      setSellers((prev) => [...prev, { id: data.party.id, name: data.party.name }]);
      setPartyId(data.party.id);
      setNewSellerName("");
      setAddingSeller(false);
    }
  };

  const handleSavePurchase = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!partyId) {
      setError("Select or add a Seller account.");
      return;
    }
    if (!projectName.trim() || !unitCode.trim()) {
      setError("Project / Society and Unit / Plot # are required.");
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
          mode: "REAL_ESTATE_PROPERTY",
          partyId,
          projectName: projectName.trim(),
          unitCode: unitCode.trim(),
          unitType,
          areaSize: areaSize.trim(),
          purchasePricePkr: Number(purchasePrice || 0),
          expectedSalePricePkr:
            expectedSalePrice !== "" ? Number(expectedSalePrice) : null,
          expectedMonthlyRentPkr:
            expectedMonthlyRent !== "" ? Number(expectedMonthlyRent) : null,
          paidNowPkr: Number(paidNowStr || 0),
          account,
          notes,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Unable to save property purchase.");
        return;
      }

      await reloadPurchases();
      setNotice(
        editingPurchase
          ? `Property purchase ${data.purchase.billNo} updated.`
          : `Property added & purchase ${data.purchase.billNo} recorded.`
      );
      setModalOpen(false);
      setEditingPurchase(null);
    } catch {
      setError("Network error while saving property purchase.");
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
        setPayError(data.error ?? "Unable to record seller payment.");
        return;
      }
      await reloadPurchases();
      setNotice(`Seller payment recorded for ${payingPurchase.billNo}.`);
      setPayingPurchase(null);
    } catch {
      setPayError("Network error while recording seller payment.");
    } finally {
      setSaving(false);
    }
  };

  const handleDeletePurchase = async (purchase: RealEstatePurchaseDTO) => {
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
        setActionError(data.error ?? "Unable to remove property purchase.");
        return;
      }
      setPurchases((prev) => prev.filter((item) => item.id !== purchase.id));
      setNotice(`Property purchase ${purchase.billNo} removed.`);
      router.refresh();
    } catch {
      setActionError("Network error while deleting property purchase.");
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[var(--text-primary)]">
            Property Purchases
          </h1>
          <p className="text-xs text-[var(--text-muted)]">
            Purchase plots, houses, shops, or apartments from Sellers. Each purchase automatically adds the property to Properties.
          </p>
        </div>

        <Button onClick={openCreateModal}>
          <Plus className="h-4 w-4" strokeWidth={2} />
          <span>Buy Property</span>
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
              <TableHead>Purchase #</TableHead>
              <TableHead>Date</TableHead>
              <TableHead>Seller</TableHead>
              <TableHead>Property</TableHead>
              <TableHead numeric>Price</TableHead>
              <TableHead numeric>Paid</TableHead>
              <TableHead numeric>Seller Payable</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {purchases.length === 0 ? (
              <TableRow>
                <TableCell colSpan={9} className="text-center text-xs text-[var(--text-muted)]">
                  No property purchases recorded yet.
                </TableCell>
              </TableRow>
            ) : (
              purchases.map((p) => (
                <TableRow key={p.id}>
                  <TableCell className="font-semibold tabular-nums">{p.billNo}</TableCell>
                  <TableCell className="text-xs text-[var(--text-muted)] tabular-nums">
                    {new Date(p.purchasedAt).toLocaleDateString("en-PK")}
                  </TableCell>
                  <TableCell>{p.sellerName}</TableCell>
                  <TableCell className="font-medium">
                    {p.propertyUnit ? (
                      <Link
                        href={`/${workspaceId}/properties/${p.propertyUnit.id}`}
                        className="underline decoration-[var(--border-default)] underline-offset-2 hover:text-[var(--accent-primary)]"
                      >
                        {p.propertyUnit.projectName} — {p.propertyUnit.unitCode}
                      </Link>
                    ) : (
                      "—"
                    )}
                  </TableCell>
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
                          Pay Seller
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
                        title="Delete Property Purchase"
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

      {/* Buy / Edit Property Modal */}
      {modalOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <Card className="max-h-[90vh] w-full max-w-2xl overflow-y-auto">
            <CardHeader>
              <CardTitle>
                {editingPurchase
                  ? `Edit Property Purchase — ${editingPurchase.billNo}`
                  : "Buy Property from Seller"}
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
                    <span className="text-xs font-semibold">Seller Account</span>
                    <button
                      type="button"
                      onClick={() => setAddingSeller((v) => !v)}
                      className="text-xs font-semibold text-[var(--accent-primary)] hover:underline cursor-pointer"
                    >
                      + Add Seller
                    </button>
                  </div>
                  <Select value={partyId} onChange={(e) => setPartyId(e.target.value)}>
                    <option value="">Select Seller...</option>
                    {sellers.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </Select>
                  {addingSeller ? (
                    <div className="flex gap-2 rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-subtle)] p-2">
                      <Input
                        placeholder="Seller full name"
                        value={newSellerName}
                        onChange={(e) => setNewSellerName(e.target.value)}
                      />
                      <Button size="sm" onClick={handleAddSeller}>
                        Add
                      </Button>
                    </div>
                  ) : null}
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <Input
                    label="Project / Society"
                    placeholder="DHA Phase 6 / City Heights"
                    value={projectName}
                    onChange={(e) => setProjectName(e.target.value)}
                    required
                  />
                  <Input
                    label="Unit / Plot #"
                    placeholder="Plot-108 / Shop-4"
                    value={unitCode}
                    onChange={(e) => setUnitCode(e.target.value)}
                    required
                  />
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  <Select
                    label="Property Type"
                    value={unitType}
                    onChange={(e) => setUnitType(e.target.value)}
                  >
                    <option value="PLOT">Plot</option>
                    <option value="HOUSE">House</option>
                    <option value="APARTMENT">Apartment</option>
                    <option value="SHOP">Shop</option>
                    <option value="OFFICE">Office</option>
                    <option value="WAREHOUSE">Warehouse</option>
                  </Select>
                  <Input
                    label="Size / Area"
                    placeholder="10 Marla"
                    value={areaSize}
                    onChange={(e) => setAreaSize(e.target.value)}
                  />
                  <Input
                    label="Purchase Price (Rs.)"
                    type="number"
                    min="1"
                    step="0.01"
                    value={purchasePrice}
                    onChange={(e) => setPurchasePrice(e.target.value)}
                    required
                  />
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <Input
                    label="Expected Sale Price (Rs. Optional)"
                    type="number"
                    min="0"
                    step="0.01"
                    value={expectedSalePrice}
                    onChange={(e) => setExpectedSalePrice(e.target.value)}
                  />
                  <Input
                    label="Expected Monthly Rent (Rs. Optional)"
                    type="number"
                    min="0"
                    step="0.01"
                    value={expectedMonthlyRent}
                    onChange={(e) => setExpectedMonthlyRent(e.target.value)}
                  />
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  <Input
                    label="Paid Now (Rs.)"
                    type="number"
                    min="0"
                    step="0.01"
                    value={paidNowStr}
                    onChange={(e) => setPaidNowStr(e.target.value)}
                  />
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
                  <Input
                    label="Notes / Registry Ref"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                  />
                </div>

                <div className="flex items-center justify-between border-t border-[var(--border-default)] pt-3">
                  <span className="text-sm font-bold tabular-nums">
                    Purchase Price: {formatPkr(Number(purchasePrice || 0))}
                  </span>
                  <div className="flex gap-2">
                    <Button variant="secondary" onClick={() => setModalOpen(false)}>
                      Cancel
                    </Button>
                    <Button type="submit" disabled={saving}>
                      {saving
                        ? "Saving..."
                        : editingPurchase
                          ? "Update Purchase"
                          : "Buy & Add Property"}
                    </Button>
                  </div>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      ) : null}

      {/* Pay Seller Modal */}
      {payingPurchase ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <Card className="w-full max-w-md">
            <CardHeader>
              <CardTitle>Pay Seller — {payingPurchase.billNo}</CardTitle>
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
                    <span className="text-[var(--text-muted)]">Seller</span>
                    <span className="font-semibold">{payingPurchase.sellerName}</span>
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
                  step="0.01"
                  value={payAmountStr}
                  onChange={(e) => setPayAmountStr(e.target.value)}
                  required
                />

                <Select
                  label="Payment Account"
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
