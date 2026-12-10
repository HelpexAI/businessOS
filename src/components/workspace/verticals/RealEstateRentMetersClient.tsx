"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, Plus, Search, X } from "lucide-react";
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

export interface RentBillDTO {
  id: string;
  propertyUnitId: string;
  unitLabel: string;
  tenantName: string;
  tenantPhone: string | null;
  billingMonth: string;
  rentAmount: number;
  electricityPrev: number;
  electricityCurr: number;
  electricityUnits: number;
  electricityAmount: number;
  gasAmount: number;
  waterMaintenance: number;
  totalAmount: number;
  paidAmount: number;
  status: string;
}

export function RealEstateRentMetersClient({
  workspaceId,
  initialBills,
  units,
  tenants,
}: {
  workspaceId: string;
  initialBills: RentBillDTO[];
  units: Array<{
    id: string;
    label: string;
    monthlyRent: number;
    tenantPartyId: string | null;
  }>;
  tenants: Array<{ id: string; name: string }>;
}) {
  const router = useRouter();
  const [bills, setBills] = useSyncedState<RentBillDTO[]>(initialBills);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");

  // Issue Bill Modal
  const [issueModalOpen, setIssueModalOpen] = useState(false);
  const [unitId, setUnitId] = useState(units[0]?.id ?? "");
  const [partyId, setPartyId] = useState(
    units[0]?.tenantPartyId ?? tenants[0]?.id ?? ""
  );
  const [billingMonth, setBillingMonth] = useState(
    new Date().toISOString().slice(0, 7)
  );
  const [rentAmount, setRentAmount] = useState(
    units[0] ? String(units[0].monthlyRent) : "0"
  );
  const [elecPrev, setElecPrev] = useState("0");
  const [elecCurr, setElecCurr] = useState("0");
  const [elecAmount, setElecAmount] = useState("0");
  const [gasAmount, setGasAmount] = useState("0");
  const [waterMaintenance, setWaterMaintenance] = useState("0");

  // View Bill Details Modal
  const [viewingBill, setViewingBill] = useState<RentBillDTO | null>(null);
  const [payAmountStr, setPayAmountStr] = useState("");
  const [payAccount, setPayAccount] = useState<
    "CASH" | "RAAST_BANK" | "EASYPAISA_JAZZCASH"
  >("CASH");

  const [saving, setSaving] = useState(false);
  const [error, setError] = useAutoDismissState(null, 4500);
  const [notice, setNotice] = useAutoDismissState(null, 3500);

  const filteredBills = useMemo(() => {
    const q = search.trim().toLowerCase();
    return bills.filter((b) => {
      if (statusFilter !== "ALL" && b.status !== statusFilter) return false;
      if (!q) return true;
      return (
        b.unitLabel.toLowerCase().includes(q) ||
        b.tenantName.toLowerCase().includes(q) ||
        b.billingMonth.toLowerCase().includes(q)
      );
    });
  }, [bills, search, statusFilter]);

  const draftTotal = useMemo(
    () =>
      Number(rentAmount || 0) +
      Number(elecAmount || 0) +
      Number(gasAmount || 0) +
      Number(waterMaintenance || 0),
    [rentAmount, elecAmount, gasAmount, waterMaintenance]
  );

  const draftUnitsConsumed = Math.max(
    0,
    Number(elecCurr || 0) - Number(elecPrev || 0)
  );

  const reload = async (): Promise<RentBillDTO[]> => {
    const res = await fetch(`/api/workspaces/${workspaceId}/rent-meters`);
    if (res.ok) {
      const data = await res.json();
      const next: RentBillDTO[] = data.bills ?? [];
      setBills(next);
      router.refresh();
      return next;
    }
    router.refresh();
    return bills;
  };

  const openIssueModal = () => {
    const firstUnit = units[0];
    setUnitId(firstUnit?.id ?? "");
    setPartyId(firstUnit?.tenantPartyId ?? tenants[0]?.id ?? "");
    setBillingMonth(new Date().toISOString().slice(0, 7));
    setRentAmount(firstUnit ? String(firstUnit.monthlyRent) : "0");
    setElecPrev("0");
    setElecCurr("0");
    setElecAmount("0");
    setGasAmount("0");
    setWaterMaintenance("0");
    setError(null);
    setIssueModalOpen(true);
  };

  const openViewModal = (bill: RentBillDTO) => {
    setViewingBill(bill);
    setPayAmountStr(String(Math.max(0, bill.totalAmount - bill.paidAmount)));
    setPayAccount("CASH");
    setError(null);
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!unitId) {
      setError("Please select a property unit.");
      return;
    }
    setError(null);
    setSaving(true);
    try {
      const res = await fetch(`/api/workspaces/${workspaceId}/rent-meters`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "CREATE_BILL",
          propertyUnitId: unitId,
          partyId,
          billingMonth,
          rentAmount: Number(rentAmount || 0),
          electricityPrev: Number(elecPrev || 0),
          electricityCurr: Number(elecCurr || 0),
          electricityAmount: Number(elecAmount || 0),
          gasAmount: Number(gasAmount || 0),
          waterMaintenance: Number(waterMaintenance || 0),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Unable to issue rent & meter bill.");
        return;
      }
      await reload();
      setNotice(`Rent & meter bill issued for ${billingMonth}.`);
      setIssueModalOpen(false);
    } catch {
      setError("Network error while issuing rent bill.");
    } finally {
      setSaving(false);
    }
  };

  const handleCollectPayment = async (
    bill: RentBillDTO,
    amountPkr: number,
    account: "CASH" | "RAAST_BANK" | "EASYPAISA_JAZZCASH"
  ) => {
    if (amountPkr <= 0) return;
    setError(null);
    setSaving(true);
    try {
      const res = await fetch(`/api/workspaces/${workspaceId}/rent-meters`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "COLLECT_RENT",
          billId: bill.id,
          amountPkr,
          account,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Unable to record payment.");
        return;
      }
      const nextBills = await reload();
      const updated = nextBills.find((b) => b.id === bill.id) ?? null;
      if (viewingBill?.id === bill.id) {
        setViewingBill(updated);
        if (updated) {
          setPayAmountStr(
            String(Math.max(0, updated.totalAmount - updated.paidAmount))
          );
        }
      }
      setNotice(`Payment recorded for ${bill.unitLabel} (${bill.billingMonth}).`);
    } catch {
      setError("Network error while recording payment.");
    } finally {
      setSaving(false);
    }
  };

  const statusTone = (status: string): "positive" | "warning" | "negative" => {
    if (status === "PAID") return "positive";
    if (status === "PARTIAL") return "warning";
    return "negative";
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[var(--text-primary)]">
            Rent &amp; Meters
          </h1>
          <p className="text-xs text-[var(--text-muted)]">
            Monthly rent plus electricity/gas sub-meter unit billing and collection status.
          </p>
        </div>

        <Button onClick={openIssueModal} disabled={units.length === 0}>
          <Plus className="h-4 w-4" strokeWidth={2} />
          <span>Issue Bill</span>
        </Button>
      </div>

      {error && !issueModalOpen && !viewingBill ? (
        <div className="rounded-[8px] border border-[var(--semantic-negative)] bg-[var(--semantic-negative-soft)] px-3 py-2 text-xs font-medium text-[var(--semantic-negative)]">
          {error}
        </div>
      ) : null}
      {notice ? (
        <div className="rounded-[8px] border border-[var(--semantic-positive)] bg-[var(--semantic-positive-soft)] px-3 py-2 text-xs font-medium text-[var(--semantic-positive)]">
          {notice}
        </div>
      ) : null}

      {/* Filter Bar */}
      <Card>
        <CardContent className="grid gap-3 p-4 sm:grid-cols-2">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[var(--text-muted)]"
              strokeWidth={1.75}
            />
            <input
              type="text"
              placeholder="Search unit, tenant, or month (YYYY-MM)..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-9 w-full rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-card)] pl-9 pr-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none"
            />
          </div>
          <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="ALL">All Statuses</option>
            <option value="UNPAID">Unpaid</option>
            <option value="PARTIAL">Partial</option>
            <option value="PAID">Paid</option>
          </Select>
        </CardContent>
      </Card>

      <TableContainer>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Month</TableHead>
              <TableHead>Property Unit</TableHead>
              <TableHead>Tenant</TableHead>
              <TableHead numeric>Rent</TableHead>
              <TableHead numeric>Elec (Units / Rs.)</TableHead>
              <TableHead numeric>Gas</TableHead>
              <TableHead numeric>Total Bill</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredBills.length === 0 ? (
              <TableRow>
                <TableCell colSpan={9} className="text-center text-xs text-[var(--text-muted)]">
                  No rent &amp; meter bills found.
                </TableCell>
              </TableRow>
            ) : (
              filteredBills.map((b) => (
                <TableRow
                  key={b.id}
                  onClick={() => openViewModal(b)}
                  className="cursor-pointer"
                >
                  <TableCell className="font-semibold tabular-nums">
                    {b.billingMonth}
                  </TableCell>
                  <TableCell className="font-medium underline decoration-[var(--border-default)] underline-offset-2">
                    {b.unitLabel}
                  </TableCell>
                  <TableCell>{b.tenantName}</TableCell>
                  <TableCell numeric>{formatPkr(b.rentAmount)}</TableCell>
                  <TableCell numeric>
                    {b.electricityUnits}u / {formatPkr(b.electricityAmount)}
                  </TableCell>
                  <TableCell numeric>{formatPkr(b.gasAmount)}</TableCell>
                  <TableCell numeric className="font-semibold">
                    {formatPkr(b.totalAmount)}
                  </TableCell>
                  <TableCell>
                    <Badge tone={statusTone(b.status)}>{b.status}</Badge>
                  </TableCell>
                  <TableCell
                    className="text-right"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="inline-flex items-center gap-1.5">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => openViewModal(b)}
                      >
                        <Eye className="h-3.5 w-3.5" />
                        <span>View</span>
                      </Button>
                      {b.status !== "PAID" ? (
                        <Button
                          size="sm"
                          variant="secondary"
                          disabled={saving}
                          onClick={() =>
                            void handleCollectPayment(
                              b,
                              Math.max(0, b.totalAmount - b.paidAmount),
                              "CASH"
                            )
                          }
                        >
                          Mark Paid
                        </Button>
                      ) : null}
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </TableContainer>

      {/* Issue Rent & Meter Bill Modal */}
      {issueModalOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <Card className="max-h-[90vh] w-full max-w-2xl overflow-y-auto">
            <CardHeader>
              <CardTitle>Issue Monthly Rent &amp; Utility Bill</CardTitle>
              <button
                type="button"
                onClick={() => setIssueModalOpen(false)}
                className="rounded-[6px] border border-[var(--border-default)] p-1 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleGenerate} className="space-y-4">
                {error ? (
                  <div className="rounded-[8px] border border-[var(--semantic-negative)] bg-[var(--semantic-negative-soft)] px-3 py-2 text-xs text-[var(--semantic-negative)]">
                    {error}
                  </div>
                ) : null}

                <div className="grid gap-3 sm:grid-cols-2">
                  <Select
                    label="Property Unit"
                    value={unitId}
                    onChange={(e) => {
                      const id = e.target.value;
                      setUnitId(id);
                      const u = units.find((x) => x.id === id);
                      if (u) {
                        setRentAmount(String(u.monthlyRent));
                        if (u.tenantPartyId) setPartyId(u.tenantPartyId);
                      }
                    }}
                  >
                    <option value="">Select Unit...</option>
                    {units.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.label}
                      </option>
                    ))}
                  </Select>

                  <Select
                    label="Tenant"
                    value={partyId}
                    onChange={(e) => setPartyId(e.target.value)}
                  >
                    <option value="">Select Tenant...</option>
                    {tenants.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </Select>
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  <Input
                    label="Billing Month (YYYY-MM)"
                    value={billingMonth}
                    onChange={(e) => setBillingMonth(e.target.value)}
                    required
                  />
                  <Input
                    label="Monthly Rent (Rs.)"
                    type="number"
                    min="0"
                    step="0.01"
                    value={rentAmount}
                    onChange={(e) => setRentAmount(e.target.value)}
                  />
                  <Input
                    label="Water / Maintenance (Rs.)"
                    type="number"
                    min="0"
                    step="0.01"
                    value={waterMaintenance}
                    onChange={(e) => setWaterMaintenance(e.target.value)}
                  />
                </div>

                <div className="grid gap-3 sm:grid-cols-4">
                  <Input
                    label="Elec Prev Reading"
                    type="number"
                    min="0"
                    value={elecPrev}
                    onChange={(e) => setElecPrev(e.target.value)}
                  />
                  <Input
                    label="Elec Curr Reading"
                    type="number"
                    min="0"
                    value={elecCurr}
                    onChange={(e) => setElecCurr(e.target.value)}
                  />
                  <Input
                    label={`Electricity (Rs. • ${draftUnitsConsumed}u)`}
                    type="number"
                    min="0"
                    step="0.01"
                    value={elecAmount}
                    onChange={(e) => setElecAmount(e.target.value)}
                  />
                  <Input
                    label="Gas Charges (Rs.)"
                    type="number"
                    min="0"
                    step="0.01"
                    value={gasAmount}
                    onChange={(e) => setGasAmount(e.target.value)}
                  />
                </div>

                <div className="flex items-center justify-between border-t border-[var(--border-default)] pt-3">
                  <span className="text-sm font-bold tabular-nums">
                    Total Bill: {formatPkr(draftTotal)}
                  </span>
                  <div className="flex gap-2">
                    <Button
                      variant="secondary"
                      onClick={() => setIssueModalOpen(false)}
                    >
                      Cancel
                    </Button>
                    <Button type="submit" disabled={saving || units.length === 0}>
                      {saving ? "Issuing..." : "Issue Bill"}
                    </Button>
                  </div>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      ) : null}

      {/* View Rent & Meter Bill Details Modal */}
      {viewingBill ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <Card className="max-h-[90vh] w-full max-w-lg overflow-y-auto">
            <CardHeader>
              <div>
                <CardTitle>
                  Rent &amp; Meter Bill — {viewingBill.billingMonth}
                </CardTitle>
                <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                  <Link
                    href={`/${workspaceId}/properties/${viewingBill.propertyUnitId}`}
                    className="underline decoration-[var(--border-default)] underline-offset-2 hover:text-[var(--accent-primary)]"
                  >
                    {viewingBill.unitLabel}
                  </Link>{" "}
                  • {viewingBill.tenantName}
                  {viewingBill.tenantPhone ? ` (${viewingBill.tenantPhone})` : ""}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setViewingBill(null)}
                className="rounded-[6px] border border-[var(--border-default)] p-1 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </CardHeader>
            <CardContent className="space-y-4">
              {error ? (
                <div className="rounded-[8px] border border-[var(--semantic-negative)] bg-[var(--semantic-negative-soft)] px-3 py-2 text-xs text-[var(--semantic-negative)]">
                  {error}
                </div>
              ) : null}

              <div className="flex items-center justify-between rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-subtle)] px-3 py-2 text-xs">
                <span className="text-[var(--text-muted)]">Bill Status</span>
                <Badge tone={statusTone(viewingBill.status)}>{viewingBill.status}</Badge>
              </div>

              <div className="space-y-2 rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-subtle)] p-3 text-xs">
                <div className="flex justify-between">
                  <span className="text-[var(--text-muted)]">Monthly Rent</span>
                  <span className="font-semibold tabular-nums">
                    {formatPkr(viewingBill.rentAmount)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[var(--text-muted)]">
                    Electricity ({viewingBill.electricityPrev} → {viewingBill.electricityCurr} ={" "}
                    {viewingBill.electricityUnits} units)
                  </span>
                  <span className="font-semibold tabular-nums">
                    {formatPkr(viewingBill.electricityAmount)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[var(--text-muted)]">Gas Charges</span>
                  <span className="font-semibold tabular-nums">
                    {formatPkr(viewingBill.gasAmount)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[var(--text-muted)]">Water / Maintenance</span>
                  <span className="font-semibold tabular-nums">
                    {formatPkr(viewingBill.waterMaintenance)}
                  </span>
                </div>
                <div className="flex justify-between border-t border-[var(--border-default)] pt-2 text-sm font-bold">
                  <span>Total Bill</span>
                  <span className="tabular-nums">{formatPkr(viewingBill.totalAmount)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[var(--text-muted)]">Paid Amount</span>
                  <span className="font-semibold text-[var(--semantic-positive)] tabular-nums">
                    {formatPkr(viewingBill.paidAmount)}
                  </span>
                </div>
                <div className="flex justify-between font-bold">
                  <span className="text-[var(--text-muted)]">Balance Due</span>
                  <span className="tabular-nums">
                    {formatPkr(
                      Math.max(0, viewingBill.totalAmount - viewingBill.paidAmount)
                    )}
                  </span>
                </div>
              </div>

              {viewingBill.status !== "PAID" ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void handleCollectPayment(
                      viewingBill,
                      Number(payAmountStr || 0),
                      payAccount
                    );
                  }}
                  className="space-y-3 rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-card)] p-3"
                >
                  <p className="text-xs font-semibold text-[var(--text-primary)]">
                    Collect Payment
                  </p>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Input
                      label="Amount (Rs.)"
                      type="number"
                      min="1"
                      max={Math.max(0, viewingBill.totalAmount - viewingBill.paidAmount)}
                      step="0.01"
                      value={payAmountStr}
                      onChange={(e) => setPayAmountStr(e.target.value)}
                      required
                    />
                    <Select
                      label="Account"
                      value={payAccount}
                      onChange={(e) =>
                        setPayAccount(
                          e.target.value as
                            | "CASH"
                            | "RAAST_BANK"
                            | "EASYPAISA_JAZZCASH"
                        )
                      }
                    >
                      <option value="CASH">Cash</option>
                      <option value="RAAST_BANK">Raast / Bank</option>
                      <option value="EASYPAISA_JAZZCASH">EasyPaisa / JazzCash</option>
                    </Select>
                  </div>
                  <div className="flex justify-end gap-2">
                    <Button
                      variant="secondary"
                      onClick={() => setViewingBill(null)}
                    >
                      Close
                    </Button>
                    <Button type="submit" disabled={saving}>
                      {saving ? "Recording..." : "Record Payment"}
                    </Button>
                  </div>
                </form>
              ) : (
                <div className="flex justify-end">
                  <Button variant="secondary" onClick={() => setViewingBill(null)}>
                    Close
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      ) : null}
    </div>
  );
}
