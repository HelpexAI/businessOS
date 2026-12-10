"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Download, Plus, Printer, Search, Trash2, X } from "lucide-react";
import { useSyncedState } from "@/hooks/useSyncedState";
import { useAutoDismissState } from "@/hooks/useAutoDismissState";
import type { BusinessType } from "@/generated/prisma/enums";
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
} from "@/components/ui";
import { formatPkr } from "@/lib/format";

export interface InvoiceDTO {
  id: string;
  invoiceNo: string;
  invoiceType: string;
  status: string;
  issueDate: string;
  dueDate: string | null;
  partyName: string;
  partyPhone: string | null;
  subtotal: number;
  discountTotal: number;
  grandTotal: number;
  paidAmount: number;
  balanceDue: number;
  notes: string | null;
  items: Array<{
    id: string;
    description: string;
    quantity: number;
    unitPrice: number;
    lineTotal: number;
  }>;
}

export function InvoicesClient({
  workspaceId,
  businessType = "KIRYANA",
  workspaceName,
  workspaceCity,
  workspacePhone,
  initialInvoices,
}: {
  workspaceId: string;
  businessType?: BusinessType;
  workspaceName: string;
  workspaceCity: string | null;
  workspacePhone: string | null;
  initialInvoices: InvoiceDTO[];
}) {
  const isRealEstate = businessType === "REAL_ESTATE";
  const router = useRouter();
  const [invoices, setInvoices] = useSyncedState<InvoiceDTO[]>(initialInvoices);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [actionError, setActionError] = useAutoDismissState(null, 4500);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Payment modal
  const [payingInvoice, setPayingInvoice] = useState<InvoiceDTO | null>(null);
  const [payAmount, setPayAmount] = useState("");
  const [payAccount, setPayAccount] = useState<"CASH" | "RAAST_BANK" | "EASYPAISA_JAZZCASH">("CASH");
  const [savingPay, setSavingPay] = useState(false);
  const [payError, setPayError] = useState<string | null>(null);

  // Print A4 preview
  const [printInvoice, setPrintInvoice] = useState<InvoiceDTO | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return invoices.filter((inv) => {
      if (statusFilter !== "ALL" && inv.status !== statusFilter) return false;
      if (!q) return true;
      return (
        inv.invoiceNo.toLowerCase().includes(q) ||
        inv.partyName.toLowerCase().includes(q)
      );
    });
  }, [invoices, search, statusFilter]);

  const totals = useMemo(() => {
    return invoices.reduce(
      (acc, inv) => {
        acc.totalInvoiced += inv.grandTotal;
        acc.collected += inv.paidAmount;
        acc.due += inv.balanceDue;
        return acc;
      },
      { totalInvoiced: 0, collected: 0, due: 0 }
    );
  }, [invoices]);

  const openPaymentModal = (inv: InvoiceDTO) => {
    setPayingInvoice(inv);
    setPayAmount(String(inv.balanceDue));
    setPayError(null);
  };

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payingInvoice) return;
    setPayError(null);
    setSavingPay(true);
    try {
      const res = await fetch(
        `/api/workspaces/${workspaceId}/invoices/${payingInvoice.id}/pay`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            amountPkr: Number(payAmount || 0),
            account: payAccount,
          }),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        setPayError(data.error ?? "Payment failed.");
        return;
      }
      setInvoices((prev) =>
        prev.map((inv) =>
          inv.id === payingInvoice.id
            ? {
                ...inv,
                status: data.invoice.status,
                paidAmount: data.invoice.paidAmount,
                balanceDue: data.invoice.balanceDue,
              }
            : inv
        )
      );
      setPayingInvoice(null);
    } catch {
      setPayError("Network error while recording payment.");
    } finally {
      setSavingPay(false);
    }
  };

  const triggerA4Print = (inv: InvoiceDTO) => {
    setPrintInvoice(inv);
    setTimeout(() => {
      window.print();
    }, 100);
  };

  const handleDeleteInvoice = async (inv: InvoiceDTO) => {
    setActionError(null);
    setDeletingId(inv.id);
    try {
      const res = await fetch(
        `/api/workspaces/${workspaceId}/invoices/${inv.id}`,
        { method: "DELETE" }
      );
      const data = await res.json();
      if (!res.ok) {
        setActionError(data.error ?? "Unable to delete invoice.");
        return;
      }
      setInvoices((prev) => prev.filter((item) => item.id !== inv.id));
      if (printInvoice?.id === inv.id) setPrintInvoice(null);
      router.refresh();
    } catch {
      setActionError("Network error while deleting invoice.");
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="no-print flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[var(--text-primary)]">
            {isRealEstate ? "Property Invoices" : "Invoices"}
          </h1>
          <p className="text-xs text-[var(--text-muted)]">
            {isRealEstate
              ? "Issue rent, installment, or property sale invoices and track buyer / tenant payments."
              : "Issue wholesale, rent, installment, or credit invoices and track partial payments."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <a
            href={`/api/workspaces/${workspaceId}/invoices?format=csv${
              statusFilter !== "ALL" ? `&status=${encodeURIComponent(statusFilter)}` : ""
            }${search.trim() ? `&q=${encodeURIComponent(search.trim())}` : ""}`}
            className="inline-flex h-9 items-center gap-1.5 rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-card)] px-3.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
          >
            <Download className="h-3.5 w-3.5" strokeWidth={1.75} />
            <span>Export CSV</span>
          </a>
          <Link
            href={`/${workspaceId}/invoices/new`}
            className="inline-flex h-9 items-center gap-1.5 rounded-[8px] border border-[var(--accent-primary)] bg-[var(--accent-primary)] px-3.5 text-xs font-semibold text-[var(--text-on-accent)] hover:bg-[var(--accent-primary-hover)]"
          >
            <Plus className="h-3.5 w-3.5" strokeWidth={2} />
            <span>Create Invoice</span>
          </Link>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="no-print grid gap-4 sm:grid-cols-3">
        <StatCard label="Total Invoiced" value={formatPkr(totals.totalInvoiced)} />
        <StatCard
          label="Collected"
          value={formatPkr(totals.collected)}
          deltaTone="positive"
          delta="Paid"
        />
        <StatCard
          label="Due / Overdue"
          value={formatPkr(totals.due)}
          deltaTone={totals.due > 0 ? "negative" : "neutral"}
          delta="Receivable"
        />
      </div>

      {/* Filter Bar */}
      {actionError ? (
        <div className="no-print rounded-[8px] border border-[var(--semantic-negative)] bg-[var(--semantic-negative-soft)] px-3 py-2 text-xs font-medium text-[var(--semantic-negative)]">
          {actionError}
        </div>
      ) : null}

      <Card className="no-print">
        <CardContent className="grid gap-3 p-4 sm:grid-cols-2">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[var(--text-muted)]"
              strokeWidth={1.75}
            />
            <input
              type="text"
              placeholder={
                isRealEstate
                  ? "Search Invoice # or Buyer / Tenant..."
                  : "Search Invoice # or Client..."
              }
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-9 w-full rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-card)] pl-9 pr-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none"
            />
          </div>

          <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="ALL">All Statuses</option>
            <option value="ISSUED">Issued</option>
            <option value="PARTIAL">Partial</option>
            <option value="PAID">Paid</option>
            <option value="OVERDUE">Overdue</option>
          </Select>
        </CardContent>
      </Card>

      {/* Invoices Table */}
      <TableContainer className="no-print">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Invoice #</TableHead>
              {isRealEstate ? <TableHead>Type</TableHead> : null}
              <TableHead>Issue Date</TableHead>
              <TableHead>Due Date</TableHead>
              <TableHead>{isRealEstate ? "Buyer / Tenant" : "Client / Party"}</TableHead>
              <TableHead>Status</TableHead>
              <TableHead numeric>Total</TableHead>
              <TableHead numeric>Balance Due</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 ? (
              <TableRow>
                <TableCell colSpan={isRealEstate ? 9 : 8} className="text-center text-xs text-[var(--text-muted)]">
                  No invoices found.
                </TableCell>
              </TableRow>
            ) : (
              filtered.map((inv) => (
                <TableRow key={inv.id}>
                  <TableCell className="font-semibold tabular-nums">{inv.invoiceNo}</TableCell>
                  {isRealEstate ? (
                    <TableCell>
                      <Badge tone="default">
                        {inv.invoiceType === "RENT"
                          ? "Rent"
                          : inv.invoiceType === "INSTALLMENT"
                            ? "Installment"
                            : inv.invoiceType === "SALE"
                              ? "Sale"
                              : inv.invoiceType}
                      </Badge>
                    </TableCell>
                  ) : null}
                  <TableCell className="text-xs text-[var(--text-muted)] tabular-nums">
                    {new Date(inv.issueDate).toLocaleDateString("en-PK")}
                  </TableCell>
                  <TableCell className="text-xs text-[var(--text-muted)] tabular-nums">
                    {inv.dueDate ? new Date(inv.dueDate).toLocaleDateString("en-PK") : "—"}
                  </TableCell>
                  <TableCell>{inv.partyName}</TableCell>
                  <TableCell>
                    <Badge
                      tone={
                        inv.status === "PAID"
                          ? "positive"
                          : inv.status === "PARTIAL"
                            ? "warning"
                            : inv.status === "OVERDUE"
                              ? "negative"
                              : "accent"
                      }
                    >
                      {inv.status}
                    </Badge>
                  </TableCell>
                  <TableCell numeric>{formatPkr(inv.grandTotal)}</TableCell>
                  <TableCell numeric>{formatPkr(inv.balanceDue)}</TableCell>
                  <TableCell className="text-right">
                    <div className="inline-flex items-center gap-1.5">
                      {inv.balanceDue > 0 ? (
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => openPaymentModal(inv)}
                        >
                          Record Payment
                        </Button>
                      ) : null}
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => triggerA4Print(inv)}
                      >
                        <Printer className="h-3.5 w-3.5" />
                        <span>A4</span>
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={deletingId === inv.id}
                        onClick={() => handleDeleteInvoice(inv)}
                        title="Delete Invoice"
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

      {/* Record Payment Modal */}
      {payingInvoice ? (
        <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4">
          <Card className="w-full max-w-md">
            <CardHeader>
              <CardTitle>Record Payment — {payingInvoice.invoiceNo}</CardTitle>
              <button
                type="button"
                onClick={() => setPayingInvoice(null)}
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
                    <span className="text-[var(--text-muted)]">Client</span>
                    <span className="font-semibold">{payingInvoice.partyName}</span>
                  </div>
                  <div className="mt-1 flex justify-between">
                    <span className="text-[var(--text-muted)]">Balance Due</span>
                    <span className="font-bold tabular-nums">
                      {formatPkr(payingInvoice.balanceDue)}
                    </span>
                  </div>
                </div>

                <Input
                  label="Payment Amount (Rs.)"
                  type="number"
                  min="1"
                  max={payingInvoice.balanceDue}
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  required
                />

                <Select
                  label="Deposit Account"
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
                  <Button variant="secondary" onClick={() => setPayingInvoice(null)}>
                    Cancel
                  </Button>
                  <Button type="submit" disabled={savingPay}>
                    {savingPay ? "Posting..." : "Confirm Payment"}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      ) : null}

      {/* Printable A4 Invoice View (hidden on screen unless printing, or previewable) */}
      {printInvoice ? (
        <div className="print-area hidden rounded-[12px] border border-[var(--border-default)] bg-white p-8 text-black print:block">
          <div className="flex items-start justify-between border-b border-gray-300 pb-4">
            <div>
              <h2 className="text-xl font-bold">{workspaceName}</h2>
              {workspaceCity ? <p className="text-xs text-gray-600">{workspaceCity}</p> : null}
              {workspacePhone ? <p className="text-xs text-gray-600">{workspacePhone}</p> : null}
            </div>
            <div className="text-right">
              <p className="text-xs font-bold uppercase text-gray-500">
                {isRealEstate
                  ? `${printInvoice.invoiceType === "RENT" ? "Rent" : printInvoice.invoiceType === "INSTALLMENT" ? "Installment" : "Property Sale"} Invoice`
                  : "Tax / Commercial Invoice"}
              </p>
              <p className="text-base font-bold tabular-nums">{printInvoice.invoiceNo}</p>
              <p className="text-xs text-gray-600 tabular-nums">
                Issue: {new Date(printInvoice.issueDate).toLocaleDateString("en-PK")}
              </p>
              {printInvoice.dueDate ? (
                <p className="text-xs text-gray-600 tabular-nums">
                  Due: {new Date(printInvoice.dueDate).toLocaleDateString("en-PK")}
                </p>
              ) : null}
            </div>
          </div>

          <div className="my-4 text-xs">
            <p className="font-semibold uppercase text-gray-500">
              {isRealEstate ? "Buyer / Tenant" : "Bill To"}
            </p>
            <p className="text-sm font-bold">{printInvoice.partyName}</p>
            {printInvoice.partyPhone ? <p>{printInvoice.partyPhone}</p> : null}
          </div>

          <table className="w-full border-collapse border border-gray-300 text-xs">
            <thead>
              <tr className="bg-gray-100">
                <th className="border border-gray-300 px-3 py-2 text-left">Description</th>
                <th className="border border-gray-300 px-3 py-2 text-right tabular-nums">Qty</th>
                <th className="border border-gray-300 px-3 py-2 text-right tabular-nums">Rate</th>
                <th className="border border-gray-300 px-3 py-2 text-right tabular-nums">Total</th>
              </tr>
            </thead>
            <tbody>
              {printInvoice.items.map((item) => (
                <tr key={item.id}>
                  <td className="border border-gray-300 px-3 py-2">{item.description}</td>
                  <td className="border border-gray-300 px-3 py-2 text-right tabular-nums">
                    {item.quantity}
                  </td>
                  <td className="border border-gray-300 px-3 py-2 text-right tabular-nums">
                    {formatPkr(item.unitPrice)}
                  </td>
                  <td className="border border-gray-300 px-3 py-2 text-right tabular-nums">
                    {formatPkr(item.lineTotal)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="ml-auto mt-4 w-64 space-y-1 text-xs">
            <div className="flex justify-between">
              <span>Subtotal:</span>
              <span className="tabular-nums">{formatPkr(printInvoice.subtotal)}</span>
            </div>
            <div className="flex justify-between">
              <span>Discount:</span>
              <span className="tabular-nums">-{formatPkr(printInvoice.discountTotal)}</span>
            </div>
            <div className="flex justify-between border-t border-gray-300 pt-1 font-bold">
              <span>Total:</span>
              <span className="tabular-nums">{formatPkr(printInvoice.grandTotal)}</span>
            </div>
            <div className="flex justify-between">
              <span>Paid:</span>
              <span className="tabular-nums">{formatPkr(printInvoice.paidAmount)}</span>
            </div>
            <div className="flex justify-between font-bold">
              <span>Balance Due:</span>
              <span className="tabular-nums">{formatPkr(printInvoice.balanceDue)}</span>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
