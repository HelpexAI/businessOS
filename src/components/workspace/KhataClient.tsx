"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Plus, UserPlus, X } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Input,
  Select,
  StatCard,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableHeader,
  TableRow,
  Tabs,
} from "@/components/ui";
import { formatPkr } from "@/lib/format";
import { useSyncedState } from "@/hooks/useSyncedState";
import { useAutoDismissState } from "@/hooks/useAutoDismissState";
import type { BusinessType } from "@/generated/prisma/enums";

export interface KhataPartyDTO {
  id: string;
  name: string;
  partyType: string;
  phone: string | null;
  city: string | null;
  currentBalance: number;
  balanceDir: "RECEIVABLE" | "PAYABLE";
}

export interface KhataEntryDTO {
  id: string;
  partyId: string;
  partyName: string;
  direction: "RECEIVABLE" | "PAYABLE";
  entryType: string;
  amount: number;
  balanceAfter: number;
  referenceNo: string | null;
  description: string | null;
  entryDate: string;
}

type PartyTypeValue = "CUSTOMER" | "VENDOR" | "TENANT" | "BUYER" | "SELLER";

export function KhataClient({
  workspaceId,
  businessType = "KIRYANA",
  initialParties,
}: {
  workspaceId: string;
  businessType?: BusinessType;
  initialParties: KhataPartyDTO[];
}) {
  const isRealEstate = businessType === "REAL_ESTATE";
  const router = useRouter();
  const [parties, setParties] = useSyncedState<KhataPartyDTO[]>(initialParties);
  const [filterTab, setFilterTab] = useState<"ALL" | "RECEIVABLE" | "PAYABLE" | "SETTLED">("ALL");
  const [partyTypeFilter, setPartyTypeFilter] = useState<string>("ALL");

  // Modal state: "ENTRY" | "PAYMENT" | "PARTY" | "EDIT_PARTY" | null
  const [modalMode, setModalMode] = useState<
    "ENTRY" | "PAYMENT" | "PARTY" | "EDIT_PARTY" | null
  >(null);
  const [editingPartyId, setEditingPartyId] = useState<string | null>(null);
  const [partyId, setPartyId] = useState(initialParties[0]?.id ?? "");
  const [actionType, setActionType] = useState<
    "ADD_RECEIVABLE" | "ADD_PAYABLE" | "COLLECT_PAYMENT" | "PAY_VENDOR"
  >("ADD_RECEIVABLE");
  const [amountStr, setAmountStr] = useState("");
  const [account, setAccount] = useState<"CASH" | "RAAST_BANK" | "EASYPAISA_JAZZCASH">("CASH");
  const [description, setDescription] = useState("");

  // New Party form
  const [newPartyName, setNewPartyName] = useState("");
  const [newPartyType, setNewPartyType] = useState<PartyTypeValue>(
    isRealEstate ? "BUYER" : "CUSTOMER"
  );
  const [newPartyPhone, setNewPartyPhone] = useState("");

  const [error, setError] = useAutoDismissState(null, 4500);
  const [saving, setSaving] = useState(false);

  const summary = useMemo(() => {
    let receivable = 0;
    let payable = 0;
    let settled = 0;
    for (const p of parties) {
      if (p.currentBalance <= 0) settled += 1;
      else if (p.balanceDir === "RECEIVABLE") receivable += p.currentBalance;
      else payable += p.currentBalance;
    }
    return { receivable, payable, settled };
  }, [parties]);

  const filteredParties = useMemo(() => {
    return parties.filter((p) => {
      if (partyTypeFilter !== "ALL") {
        if (partyTypeFilter === "BUYER_TENANT") {
          if (p.partyType !== "BUYER" && p.partyType !== "TENANT" && p.partyType !== "BOTH") {
            return false;
          }
        } else if (partyTypeFilter === "SELLER") {
          if (p.partyType !== "SELLER" && p.partyType !== "VENDOR" && p.partyType !== "BOTH") {
            return false;
          }
        } else if (p.partyType !== partyTypeFilter) {
          return false;
        }
      }
      if (filterTab === "SETTLED") return p.currentBalance <= 0;
      if (filterTab === "RECEIVABLE")
        return p.currentBalance > 0 && p.balanceDir === "RECEIVABLE";
      if (filterTab === "PAYABLE")
        return p.currentBalance > 0 && p.balanceDir === "PAYABLE";
      return true;
    });
  }, [parties, filterTab, partyTypeFilter]);

  const refreshKhata = async () => {
    const res = await fetch(`/api/workspaces/${workspaceId}/khata`);
    if (res.ok) {
      const data = await res.json();
      setParties(data.parties ?? []);
    }
    router.refresh();
  };

  const openModalForParty = (
    mode: "ENTRY" | "PAYMENT",
    targetParty?: KhataPartyDTO
  ) => {
    setError(null);
    const chosen = targetParty ?? parties[0];
    if (chosen) {
      setPartyId(chosen.id);
      if (mode === "PAYMENT") {
        setActionType(
          chosen.balanceDir === "PAYABLE" ? "PAY_VENDOR" : "COLLECT_PAYMENT"
        );
        setAmountStr(chosen.currentBalance > 0 ? String(chosen.currentBalance) : "");
      } else {
        setActionType(
          chosen.partyType === "VENDOR" || chosen.partyType === "SELLER"
            ? "ADD_PAYABLE"
            : "ADD_RECEIVABLE"
        );
        setAmountStr("");
      }
    }
    setDescription("");
    setModalMode(mode);
  };

  const handleSubmitKhata = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const res = await fetch(`/api/workspaces/${workspaceId}/khata`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          partyId,
          action: actionType,
          amountPkr: Number(amountStr || 0),
          account,
          description,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Failed to post Khata entry.");
        return;
      }
      await refreshKhata();
      setModalMode(null);
    } catch {
      setError("Network error while updating Khata.");
    } finally {
      setSaving(false);
    }
  };

  const openEditPartyModal = (party: KhataPartyDTO) => {
    setError(null);
    setEditingPartyId(party.id);
    setNewPartyName(party.name);
    if (isRealEstate) {
      setNewPartyType(
        party.partyType === "SELLER" || party.partyType === "VENDOR"
          ? "SELLER"
          : "BUYER"
      );
    } else {
      setNewPartyType((party.partyType as PartyTypeValue) ?? "CUSTOMER");
    }
    setNewPartyPhone(party.phone ?? "");
    setModalMode("EDIT_PARTY");
  };

  const handleCreateOrUpdateParty = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const isEdit = modalMode === "EDIT_PARTY" && editingPartyId;
      const endpoint = isEdit
        ? `/api/workspaces/${workspaceId}/parties/${editingPartyId}`
        : `/api/workspaces/${workspaceId}/parties`;
      const method = isEdit ? "PATCH" : "POST";

      const res = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newPartyName,
          partyType: newPartyType,
          phone: newPartyPhone,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Unable to save party.");
        return;
      }
      await refreshKhata();
      setPartyId(data.party.id);
      setEditingPartyId(null);
      setNewPartyName("");
      setNewPartyPhone("");
      setModalMode(null);
    } catch {
      setError("Network error while saving party.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[var(--text-primary)]">
            Accounts
          </h1>
          <p className="text-xs text-[var(--text-muted)]">
            {isRealEstate
              ? "Manage Buyer / Tenant and Seller accounts, property receivables, and seller payables."
              : "Track customer Udhaar receivables, vendor payables, and cash/bank settlements."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="secondary"
            onClick={() => {
              setEditingPartyId(null);
              setNewPartyName("");
              setNewPartyPhone("");
              setNewPartyType(isRealEstate ? "BUYER" : "CUSTOMER");
              setModalMode("PARTY");
            }}
          >
            <UserPlus className="h-3.5 w-3.5" strokeWidth={1.75} />
            <span>{isRealEstate ? "+ Add Account" : "+ Add Party"}</span>
          </Button>
          <Button
            variant="secondary"
            onClick={() => openModalForParty("ENTRY")}
            disabled={parties.length === 0}
          >
            <Plus className="h-3.5 w-3.5" strokeWidth={2} />
            <span>+ Add Entry</span>
          </Button>
          <Button
            onClick={() => openModalForParty("PAYMENT")}
            disabled={parties.length === 0}
          >
            <span>Record Payment</span>
          </Button>
        </div>
      </div>

      {/* Summary KPIs */}
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label={isRealEstate ? "Total Receivable" : "Total Receivable (Lena)"}
          value={formatPkr(summary.receivable)}
          deltaTone="warning"
          delta={isRealEstate ? "Buyers / Tenants" : "Udhaar"}
        />
        <StatCard
          label={isRealEstate ? "Total Payable" : "Total Payable (Dena)"}
          value={formatPkr(summary.payable)}
          deltaTone="negative"
          delta={isRealEstate ? "Sellers" : "Vendors"}
        />
        <StatCard
          label="Settled Accounts"
          value={summary.settled}
          deltaTone="positive"
          delta="Zero balance"
        />
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Tabs
          activeTab={filterTab}
          onChange={(id) =>
            setFilterTab(id as "ALL" | "RECEIVABLE" | "PAYABLE" | "SETTLED")
          }
          tabs={[
            { id: "ALL", label: "All Parties", badge: parties.length },
            { id: "RECEIVABLE", label: "Receivable" },
            { id: "PAYABLE", label: "Payable" },
            { id: "SETTLED", label: "Settled" },
          ]}
        />

        <div className="w-full sm:w-52">
          <Select
            aria-label="Filter by party type"
            value={partyTypeFilter}
            onChange={(e) => setPartyTypeFilter(e.target.value)}
          >
            <option value="ALL">All Types</option>
            {isRealEstate ? (
              <>
                <option value="BUYER_TENANT">Buyer / Tenant</option>
                <option value="SELLER">Seller</option>
              </>
            ) : (
              <>
                <option value="CUSTOMER">Customer</option>
                <option value="VENDOR">Vendor</option>
                <option value="TENANT">Tenant</option>
                <option value="BUYER">Buyer</option>
                <option value="SELLER">Seller</option>
                <option value="BOTH">Both (Customer &amp; Vendor)</option>
              </>
            )}
          </Select>
        </div>
      </div>

      {/* Party Directory Table */}
      <TableContainer>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Party Name</TableHead>
              <TableHead>Type</TableHead>
              <TableHead>Phone</TableHead>
              <TableHead>Status</TableHead>
              <TableHead numeric>Balance (PKR)</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredParties.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="text-center text-xs text-[var(--text-muted)]">
                  No parties in this view.
                </TableCell>
              </TableRow>
            ) : (
              filteredParties.map((party) => {
                const isSettled = party.currentBalance <= 0;
                return (
                  <TableRow key={party.id}>
                    <TableCell className="font-semibold">{party.name}</TableCell>
                    <TableCell>
                      <Badge tone="default">
                        {isRealEstate
                          ? party.partyType === "SELLER" ||
                            party.partyType === "VENDOR"
                            ? "Seller"
                            : "Buyer / Tenant"
                          : party.partyType}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs text-[var(--text-muted)] tabular-nums">
                      {party.phone ?? "—"}
                    </TableCell>
                    <TableCell>
                      {isSettled ? (
                        <Badge tone="positive">Settled</Badge>
                      ) : party.balanceDir === "RECEIVABLE" ? (
                        <Badge tone="warning">Receivable</Badge>
                      ) : (
                        <Badge tone="negative">Payable</Badge>
                      )}
                    </TableCell>
                    <TableCell numeric>{formatPkr(party.currentBalance)}</TableCell>
                    <TableCell className="text-right">
                      <div className="inline-flex gap-1.5">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => openEditPartyModal(party)}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => openModalForParty("ENTRY", party)}
                        >
                          + Entry
                        </Button>
                        <Button
                          size="sm"
                          onClick={() => openModalForParty("PAYMENT", party)}
                        >
                          Record Payment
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

      {/* Add Entry / Record Payment Modal */}
      {modalMode === "ENTRY" || modalMode === "PAYMENT" ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4">
          <Card className="w-full max-w-md">
            <CardHeader>
              <CardTitle>
                {modalMode === "PAYMENT" ? "Record Khata Payment" : "Add Khata Entry"}
              </CardTitle>
              <button
                type="button"
                onClick={() => setModalMode(null)}
                className="rounded-[6px] border border-[var(--border-default)] p-1 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSubmitKhata} className="space-y-4">
                {error ? (
                  <div className="rounded-[8px] border border-[var(--semantic-negative)] bg-[var(--semantic-negative-soft)] px-3 py-2 text-xs text-[var(--semantic-negative)]">
                    {error}
                  </div>
                ) : null}

                <Select
                  label="Party"
                  value={partyId}
                  onChange={(e) => setPartyId(e.target.value)}
                >
                  {parties.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.balanceDir}: {formatPkr(p.currentBalance)})
                    </option>
                  ))}
                </Select>

                <Select
                  label="Action"
                  value={actionType}
                  onChange={(e) =>
                    setActionType(
                      e.target.value as
                        | "ADD_RECEIVABLE"
                        | "ADD_PAYABLE"
                        | "COLLECT_PAYMENT"
                        | "PAY_VENDOR"
                    )
                  }
                >
                  {modalMode === "ENTRY" ? (
                    <>
                      <option value="ADD_RECEIVABLE">Add Receivable (Customer Udhaar)</option>
                      <option value="ADD_PAYABLE">Add Payable (Vendor Credit)</option>
                    </>
                  ) : (
                    <>
                      <option value="COLLECT_PAYMENT">Collect Payment (Money In)</option>
                      <option value="PAY_VENDOR">Pay Vendor (Money Out)</option>
                    </>
                  )}
                </Select>

                <Input
                  label="Amount (Rs.)"
                  type="number"
                  min="1"
                  step="0.01"
                  value={amountStr}
                  onChange={(e) => setAmountStr(e.target.value)}
                  required
                />

                {modalMode === "PAYMENT" ? (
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
                ) : null}

                <Input
                  label="Description / Note"
                  placeholder="Optional reference..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />

                <div className="flex justify-end gap-2 pt-2">
                  <Button variant="secondary" onClick={() => setModalMode(null)}>
                    Cancel
                  </Button>
                  <Button type="submit" disabled={saving}>
                    {saving ? "Posting..." : "Save"}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      ) : null}

      {/* Add / Edit Party Modal */}
      {modalMode === "PARTY" || modalMode === "EDIT_PARTY" ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4">
          <Card className="w-full max-w-md">
            <CardHeader>
              <CardTitle>
                {modalMode === "EDIT_PARTY"
                  ? isRealEstate
                    ? "Edit Account Details"
                    : "Edit Party Details"
                  : isRealEstate
                    ? "Add Buyer / Tenant or Seller"
                    : "Add Customer / Vendor Party"}
              </CardTitle>
              <button
                type="button"
                onClick={() => setModalMode(null)}
                className="rounded-[6px] border border-[var(--border-default)] p-1 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleCreateOrUpdateParty} className="space-y-4">
                {error ? (
                  <div className="rounded-[8px] border border-[var(--semantic-negative)] bg-[var(--semantic-negative-soft)] px-3 py-2 text-xs text-[var(--semantic-negative)]">
                    {error}
                  </div>
                ) : null}
                <Input
                  label={isRealEstate ? "Account Name" : "Party Name"}
                  placeholder={
                    isRealEstate ? "e.g. Usman Builders / Ahmed" : "e.g. Tariq General Store"
                  }
                  value={newPartyName}
                  onChange={(e) => setNewPartyName(e.target.value)}
                  required
                />
                <Select
                  label={isRealEstate ? "Account Type" : "Party Type"}
                  value={newPartyType}
                  onChange={(e) =>
                    setNewPartyType(e.target.value as PartyTypeValue)
                  }
                >
                  {isRealEstate ? (
                    <>
                      <option value="BUYER">Buyer / Tenant</option>
                      <option value="SELLER">Seller</option>
                    </>
                  ) : (
                    <>
                      <option value="CUSTOMER">Customer</option>
                      <option value="VENDOR">Vendor / Supplier</option>
                      <option value="TENANT">Tenant</option>
                      <option value="BUYER">Buyer</option>
                      <option value="SELLER">Seller</option>
                    </>
                  )}
                </Select>
                <Input
                  label="Phone"
                  placeholder="0300-1234567"
                  value={newPartyPhone}
                  onChange={(e) => setNewPartyPhone(e.target.value)}
                />
                <div className="flex justify-end gap-2 pt-2">
                  <Button variant="secondary" onClick={() => setModalMode(null)}>
                    Cancel
                  </Button>
                  <Button type="submit" disabled={saving}>
                    {saving
                      ? "Saving..."
                      : modalMode === "EDIT_PARTY"
                        ? "Update Party"
                        : "Create Party"}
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
