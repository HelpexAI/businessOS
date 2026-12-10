"use client";

import React, { useMemo, useState } from "react";
import { X } from "lucide-react";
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
import { BUSINESS_TYPE_META } from "@/lib/navigation/workspaceTabs";
import type { BusinessType } from "@/generated/prisma/enums";

export interface AdminSubWorkspaceDTO {
  id: string;
  name: string;
  businessType: BusinessType;
  ownerEmail: string;
  monthlyPricePkr: number;
  subscriptionStatus: string;
  trialEndsAt: string;
}

export interface SubPaymentDTO {
  id: string;
  workspaceName: string;
  amountPkr: number;
  paymentMethod: string;
  referenceNo: string | null;
  monthsAdded: number;
  recordedBy: string | null;
  paidAt: string;
}

export function AdminSubscriptionsClient({
  initialWorkspaces,
  initialPayments,
}: {
  initialWorkspaces: AdminSubWorkspaceDTO[];
  initialPayments: SubPaymentDTO[];
}) {
  const [workspaces, setWorkspaces] =
    useSyncedState<AdminSubWorkspaceDTO[]>(initialWorkspaces);
  const [payments, setPayments] = useSyncedState<SubPaymentDTO[]>(initialPayments);
  const [tierFilter, setTierFilter] = useState("ALL");
  const [billingFilter, setBillingFilter] = useState("ALL");
  const [nowMs] = useState(() => Date.now());

  const [selectedWs, setSelectedWs] = useState<AdminSubWorkspaceDTO | null>(null);
  const [action, setAction] = useState<"RECORD_PAYMENT" | "START_60_DAY_TRIAL">(
    "RECORD_PAYMENT"
  );
  const [amountPkr, setAmountPkr] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<
    "CASH" | "RAAST_BANK" | "EASYPAISA_JAZZCASH"
  >("RAAST_BANK");
  const [monthsAdded, setMonthsAdded] = useState("1");
  const [referenceNo, setReferenceNo] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const filtered = useMemo(() => {
    return workspaces.filter((ws) => {
      if (tierFilter !== "ALL" && String(ws.monthlyPricePkr) !== tierFilter)
        return false;
      const daysLeft = Math.ceil(
        (new Date(ws.trialEndsAt).getTime() - nowMs) / (1000 * 60 * 60 * 24)
      );
      if (billingFilter === "PAID" && ws.subscriptionStatus !== "ACTIVE")
        return false;
      if (
        billingFilter === "TRIAL_ENDING" &&
        !(ws.subscriptionStatus === "TRIAL" && daysLeft <= 14)
      )
        return false;
      if (
        billingFilter === "OVERDUE" &&
        !(ws.subscriptionStatus === "PAST_DUE" || ws.subscriptionStatus === "SUSPENDED")
      )
        return false;
      return true;
    });
  }, [workspaces, tierFilter, billingFilter, nowMs]);

  const openModal = (ws: AdminSubWorkspaceDTO) => {
    setSelectedWs(ws);
    setAction("RECORD_PAYMENT");
    setAmountPkr(String(ws.monthlyPricePkr));
    setMonthsAdded("1");
    setReferenceNo("");
    setError(null);
  };

  const reload = async () => {
    const res = await fetch("/api/admin/subscriptions");
    if (res.ok) {
      const data = await res.json();
      setWorkspaces(data.workspaces ?? []);
      setPayments(data.payments ?? []);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedWs) return;
    setError(null);
    setSaving(true);
    try {
      const res = await fetch("/api/admin/subscriptions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          businessId: selectedWs.id,
          action,
          amountPkr: Number(amountPkr || 0),
          paymentMethod,
          monthsAdded: Number(monthsAdded || 1),
          referenceNo,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Unable to save subscription change.");
        return;
      }
      await reload();
      setSelectedWs(null);
    } catch {
      setError("Network error while updating subscription.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-[var(--text-primary)]">
          Subscriptions, Trials &amp; Payment Verification
        </h1>
        <p className="text-xs text-[var(--text-muted)]">
          Verify Cash, Raast / Bank, or EasyPaisa / JazzCash payments and manage 60-day trials.
        </p>
      </div>

      <Card>
        <CardContent className="grid gap-3 p-4 sm:grid-cols-2">
          <Select value={tierFilter} onChange={(e) => setTierFilter(e.target.value)}>
            <option value="ALL">All Plan Tiers</option>
            <option value="2000">Rs. 2,000/mo (Kiryana)</option>
            <option value="3000">Rs. 3,000/mo (Medical / Electronics)</option>
            <option value="4500">Rs. 4,500/mo (Wholesale / Real Estate)</option>
          </Select>

          <Select
            value={billingFilter}
            onChange={(e) => setBillingFilter(e.target.value)}
          >
            <option value="ALL">All Billing States</option>
            <option value="PAID">Paid (Active)</option>
            <option value="TRIAL_ENDING">Trial Ending (&le; 14 days)</option>
            <option value="OVERDUE">Overdue / Suspended</option>
          </Select>
        </CardContent>
      </Card>

      <TableContainer>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Workspace</TableHead>
              <TableHead>Type</TableHead>
              <TableHead numeric>Plan Tier</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Expires / Trial Ends</TableHead>
              <TableHead className="text-right">Action</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="text-center text-xs text-[var(--text-muted)]">
                  No subscriptions match the selected filters.
                </TableCell>
              </TableRow>
            ) : (
              filtered.map((ws) => {
                const daysLeft = Math.ceil(
                  (new Date(ws.trialEndsAt).getTime() - nowMs) / (1000 * 60 * 60 * 24)
                );
                return (
                  <TableRow key={ws.id}>
                    <TableCell>
                      <p className="font-semibold">{ws.name}</p>
                      <p className="text-[11px] text-[var(--text-muted)]">{ws.ownerEmail}</p>
                    </TableCell>
                    <TableCell>
                      <Badge tone="accent">
                        {BUSINESS_TYPE_META[ws.businessType].shortLabel}
                      </Badge>
                    </TableCell>
                    <TableCell numeric>{formatPkr(ws.monthlyPricePkr)}/mo</TableCell>
                    <TableCell>
                      <Badge
                        tone={
                          ws.subscriptionStatus === "ACTIVE"
                            ? "positive"
                            : ws.subscriptionStatus === "TRIAL"
                              ? "warning"
                              : "negative"
                        }
                      >
                        {ws.subscriptionStatus}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs tabular-nums">
                      {new Date(ws.trialEndsAt).toLocaleDateString("en-PK")}{" "}
                      <span className="text-[var(--text-muted)]">
                        ({Math.max(0, daysLeft)}d)
                      </span>
                    </TableCell>
                    <TableCell className="text-right">
                      <Button size="sm" onClick={() => openModal(ws)}>
                        Record Payment
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </TableContainer>

      {/* Verified Payment Log */}
      <div className="space-y-2">
        <h2 className="text-sm font-semibold">Recent Verified Payments</h2>
        <TableContainer>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Date</TableHead>
                <TableHead>Workspace</TableHead>
                <TableHead>Method</TableHead>
                <TableHead>Reference</TableHead>
                <TableHead numeric>Months</TableHead>
                <TableHead numeric>Amount (PKR)</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {payments.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center text-xs text-[var(--text-muted)]">
                    No subscription payments recorded yet.
                  </TableCell>
                </TableRow>
              ) : (
                payments.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell className="text-xs text-[var(--text-muted)] tabular-nums">
                      {new Date(p.paidAt).toLocaleDateString("en-PK")}
                    </TableCell>
                    <TableCell className="font-semibold">{p.workspaceName}</TableCell>
                    <TableCell>
                      <Badge tone="default">{p.paymentMethod}</Badge>
                    </TableCell>
                    <TableCell className="font-mono text-xs">
                      {p.referenceNo ?? "—"}
                    </TableCell>
                    <TableCell numeric>{p.monthsAdded}m</TableCell>
                    <TableCell numeric className="text-[var(--semantic-positive)]">
                      {formatPkr(p.amountPkr)}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </div>

      {selectedWs ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4">
          <Card className="w-full max-w-md">
            <CardHeader>
              <CardTitle>Subscription Action — {selectedWs.name}</CardTitle>
              <button
                type="button"
                onClick={() => setSelectedWs(null)}
                className="rounded-[6px] border border-[var(--border-default)] p-1 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSubmit} className="space-y-4">
                {error ? (
                  <div className="rounded-[8px] border border-[var(--semantic-negative)] bg-[var(--semantic-negative-soft)] px-3 py-2 text-xs text-[var(--semantic-negative)]">
                    {error}
                  </div>
                ) : null}
                <Select
                  label="Action"
                  value={action}
                  onChange={(e) =>
                    setAction(e.target.value as "RECORD_PAYMENT" | "START_60_DAY_TRIAL")
                  }
                >
                  <option value="RECORD_PAYMENT">Record Verified Payment (Set ACTIVE)</option>
                  <option value="START_60_DAY_TRIAL">Reset / Grant 60-Day Free Trial</option>
                </Select>

                {action === "RECORD_PAYMENT" ? (
                  <>
                    <div className="grid grid-cols-2 gap-3">
                      <Input
                        label="Amount (Rs.)"
                        type="number"
                        min="1"
                        value={amountPkr}
                        onChange={(e) => setAmountPkr(e.target.value)}
                        required
                      />
                      <Input
                        label="Months Added"
                        type="number"
                        min="1"
                        max="24"
                        value={monthsAdded}
                        onChange={(e) => {
                          setMonthsAdded(e.target.value);
                          const m = Math.max(1, Number(e.target.value || 1));
                          setAmountPkr(String(selectedWs.monthlyPricePkr * m));
                        }}
                        required
                      />
                    </div>

                    <Select
                      label="Payment Method"
                      value={paymentMethod}
                      onChange={(e) =>
                        setPaymentMethod(
                          e.target.value as "CASH" | "RAAST_BANK" | "EASYPAISA_JAZZCASH"
                        )
                      }
                    >
                      <option value="CASH">Cash</option>
                      <option value="RAAST_BANK">Raast / Bank Transfer</option>
                      <option value="EASYPAISA_JAZZCASH">EasyPaisa / JazzCash</option>
                    </Select>

                    <Input
                      label="Reference / Slip #"
                      placeholder="RAAST-998120"
                      value={referenceNo}
                      onChange={(e) => setReferenceNo(e.target.value)}
                    />
                  </>
                ) : null}

                <div className="flex justify-end gap-2 pt-2">
                  <Button variant="secondary" onClick={() => setSelectedWs(null)}>
                    Cancel
                  </Button>
                  <Button type="submit" disabled={saving}>
                    {saving ? "Saving..." : "Confirm"}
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
