"use client";

import React, { useMemo, useState } from "react";
import { Download, Search } from "lucide-react";
import {
  Badge,
  Card,
  CardContent,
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

export interface TransactionDTO {
  id: string;
  txnCode: string;
  occurredAt: string;
  source: string;
  partyName: string;
  referenceNo: string | null;
  description: string | null;
  account: string;
  direction: "IN" | "OUT";
  amount: number;
}

export function TransactionsClient({
  workspaceId,
  initialTransactions,
}: {
  workspaceId: string;
  initialTransactions: TransactionDTO[];
}) {
  const [search, setSearch] = useState("");
  const [direction, setDirection] = useState("ALL");
  const [source, setSource] = useState("ALL");
  const [account, setAccount] = useState("ALL");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return initialTransactions.filter((tx) => {
      if (direction !== "ALL" && tx.direction !== direction) return false;
      if (source !== "ALL" && tx.source !== source) return false;
      if (account !== "ALL" && tx.account !== account) return false;

      const dateStr = tx.occurredAt.slice(0, 10);
      if (fromDate && dateStr < fromDate) return false;
      if (toDate && dateStr > toDate) return false;

      if (!q) return true;
      return (
        tx.txnCode.toLowerCase().includes(q) ||
        tx.partyName.toLowerCase().includes(q) ||
        (tx.referenceNo?.toLowerCase().includes(q) ?? false) ||
        (tx.description?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [initialTransactions, search, direction, source, account, fromDate, toDate]);

  const summary = useMemo(() => {
    let moneyIn = 0;
    let moneyOut = 0;
    for (const tx of filtered) {
      if (tx.direction === "IN") moneyIn += tx.amount;
      else moneyOut += tx.amount;
    }
    return {
      moneyIn,
      moneyOut,
      netCashFlow: moneyIn - moneyOut,
    };
  }, [filtered]);

  const exportUrl = useMemo(() => {
    const params = new URLSearchParams({ format: "csv" });
    if (search.trim()) params.set("q", search.trim());
    if (direction !== "ALL") params.set("direction", direction);
    if (source !== "ALL") params.set("source", source);
    if (account !== "ALL") params.set("account", account);
    if (fromDate) params.set("from", fromDate);
    if (toDate) params.set("to", toDate);
    return `/api/workspaces/${workspaceId}/transactions?${params.toString()}`;
  }, [workspaceId, search, direction, source, account, fromDate, toDate]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[var(--text-primary)]">
            Transactions Ledger
          </h1>
          <p className="text-xs text-[var(--text-muted)]">
            Immutable Money In &amp; Money Out audit trail across sales, invoices, purchases, Khata, and expenses.
          </p>
        </div>

        <a
          href={exportUrl}
          className="inline-flex h-9 items-center gap-1.5 rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-card)] px-3.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
        >
          <Download className="h-3.5 w-3.5" strokeWidth={1.75} />
          <span>Export CSV</span>
        </a>
      </div>

      {/* 3 KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Money In"
          value={formatPkr(summary.moneyIn)}
          delta="IN"
          deltaTone="positive"
        />
        <StatCard
          label="Money Out"
          value={formatPkr(summary.moneyOut)}
          delta="OUT"
          deltaTone="negative"
        />
        <StatCard
          label="Net Cash Flow"
          value={formatPkr(summary.netCashFlow)}
          deltaTone={summary.netCashFlow >= 0 ? "positive" : "negative"}
          delta={summary.netCashFlow >= 0 ? "Surplus" : "Deficit"}
        />
      </div>

      {/* Filter Bar */}
      <Card>
        <CardContent className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-6">
          <div className="relative lg:col-span-2">
            <Search
              className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[var(--text-muted)]"
              strokeWidth={1.75}
            />
            <input
              type="text"
              placeholder="Search Txn ID, party, or ref..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-9 w-full rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-card)] pl-9 pr-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none"
            />
          </div>

          <Select value={direction} onChange={(e) => setDirection(e.target.value)}>
            <option value="ALL">All Directions</option>
            <option value="IN">Money In (IN)</option>
            <option value="OUT">Money Out (OUT)</option>
          </Select>

          <Select value={source} onChange={(e) => setSource(e.target.value)}>
            <option value="ALL">All Sources</option>
            <option value="SALE">Sale (POS)</option>
            <option value="INVOICE_PAYMENT">Invoice Payment</option>
            <option value="KHATA_RECOVERY">Khata Recovery</option>
            <option value="PURCHASE">Purchase</option>
            <option value="EXPENSE">Expense</option>
            <option value="KHATA">Khata Vendor Pay</option>
            <option value="RENT_INSTALLMENT">Rent / Installment</option>
          </Select>

          <Select value={account} onChange={(e) => setAccount(e.target.value)}>
            <option value="ALL">All Accounts</option>
            <option value="CASH">Cash</option>
            <option value="RAAST_BANK">Raast / Bank</option>
            <option value="EASYPAISA_JAZZCASH">EasyPaisa / JazzCash</option>
          </Select>

          <div className="grid grid-cols-2 gap-2">
            <Input
              type="date"
              aria-label="From date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
            />
            <Input
              type="date"
              aria-label="To date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
            />
          </div>
        </CardContent>
      </Card>

      {/* Ledger Table */}
      <TableContainer>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Txn ID</TableHead>
              <TableHead>Date &amp; Time</TableHead>
              <TableHead>Source</TableHead>
              <TableHead>Party / Reference</TableHead>
              <TableHead>Account</TableHead>
              <TableHead>Direction</TableHead>
              <TableHead numeric>Amount</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="text-center text-xs text-[var(--text-muted)]">
                  No transactions match the selected filters.
                </TableCell>
              </TableRow>
            ) : (
              filtered.map((tx) => (
                <TableRow key={tx.id}>
                  <TableCell className="font-semibold tabular-nums">{tx.txnCode}</TableCell>
                  <TableCell className="text-xs text-[var(--text-muted)] tabular-nums">
                    {new Date(tx.occurredAt).toLocaleString("en-PK", {
                      dateStyle: "medium",
                      timeStyle: "short",
                    })}
                  </TableCell>
                  <TableCell>
                    <Badge tone="default">{tx.source}</Badge>
                  </TableCell>
                  <TableCell>
                    <span>{tx.partyName}</span>
                    {tx.referenceNo ? (
                      <span className="ml-2 text-xs text-[var(--text-muted)] tabular-nums">
                        ({tx.referenceNo})
                      </span>
                    ) : null}
                  </TableCell>
                  <TableCell className="text-xs text-[var(--text-muted)]">
                    {tx.account}
                  </TableCell>
                  <TableCell>
                    <Badge tone={tx.direction === "IN" ? "positive" : "negative"}>
                      {tx.direction}
                    </Badge>
                  </TableCell>
                  <TableCell
                    numeric
                    className={
                      tx.direction === "IN"
                        ? "text-[var(--semantic-positive)]"
                        : "text-[var(--semantic-negative)]"
                    }
                  >
                    {tx.direction === "IN" ? "+" : "-"}
                    {formatPkr(tx.amount)}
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
