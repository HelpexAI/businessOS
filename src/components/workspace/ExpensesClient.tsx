"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Pencil, X } from "lucide-react";
import { useSyncedState } from "@/hooks/useSyncedState";
import { useAutoDismissState } from "@/hooks/useAutoDismissState";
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

export interface ExpenseDTO {
  id: string;
  category: string;
  title: string;
  amount: number;
  paymentMethod: string;
  expenseDate: string;
}

const DEFAULT_EXPENSE_CATEGORIES = [
  "Shop Rent",
  "Electricity & Utilities",
  "Staff Salary",
  "Transport & Delivery",
  "Tea & Refreshments",
  "Repairs & Maintenance",
  "Miscellaneous",
];

function methodToAccount(method: string): "CASH" | "RAAST_BANK" | "EASYPAISA_JAZZCASH" {
  if (method === "BANK_TRANSFER" || method === "CARD" || method === "CHEQUE") {
    return "RAAST_BANK";
  }
  if (method === "EASYPAISA" || method === "JAZZCASH") {
    return "EASYPAISA_JAZZCASH";
  }
  return "CASH";
}

export function ExpensesClient({
  workspaceId,
  initialExpenses,
  initialCategories = [],
}: {
  workspaceId: string;
  initialExpenses: ExpenseDTO[];
  initialCategories?: string[];
}) {
  const router = useRouter();
  const [expenses, setExpenses] = useSyncedState<ExpenseDTO[]>(initialExpenses);
  const [categories, setCategories] = useState<string[]>(() => {
    const merged = new Set(DEFAULT_EXPENSE_CATEGORIES);
    for (const c of initialCategories) {
      if (c.trim()) merged.add(c.trim());
    }
    for (const e of initialExpenses) {
      if (e.category.trim()) merged.add(e.category.trim());
    }
    return Array.from(merged);
  });
  const [category, setCategory] = useState(
    () => categories[0] ?? DEFAULT_EXPENSE_CATEGORIES[0]
  );
  const [showAddCategory, setShowAddCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [title, setTitle] = useState("");
  const [account, setAccount] = useState<"CASH" | "RAAST_BANK" | "EASYPAISA_JAZZCASH">(
    "CASH"
  );
  const [amountStr, setAmountStr] = useState("");
  const [error, setError] = useAutoDismissState(null, 4500);
  const [saving, setSaving] = useState(false);

  // Edit expense modal
  const [editing, setEditing] = useState<ExpenseDTO | null>(null);
  const [editCat, setEditCat] = useState(DEFAULT_EXPENSE_CATEGORIES[0]);
  const [editTitle, setEditTitle] = useState("");
  const [editAccount, setEditAccount] = useState<
    "CASH" | "RAAST_BANK" | "EASYPAISA_JAZZCASH"
  >("CASH");
  const [editAmountStr, setEditAmountStr] = useState("");
  const [editError, setEditError] = useState<string | null>(null);

  const handleAddCategory = (target: "create" | "edit") => {
    const trimmed = newCategoryName.trim();
    if (!trimmed) return;
    setCategories((prev) =>
      prev.some((c) => c.toLowerCase() === trimmed.toLowerCase())
        ? prev
        : [...prev, trimmed]
    );
    const exactMatch =
      categories.find((c) => c.toLowerCase() === trimmed.toLowerCase()) ??
      trimmed;
    if (target === "create") {
      setCategory(exactMatch);
    } else {
      setEditCat(exactMatch);
    }
    setNewCategoryName("");
    setShowAddCategory(false);
  };

  const totalExpenses = useMemo(
    () => expenses.reduce((sum, e) => sum + e.amount, 0),
    [expenses]
  );

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const res = await fetch(`/api/workspaces/${workspaceId}/expenses`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          category,
          title,
          account,
          amountPkr: Number(amountStr || 0),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Unable to save expense.");
        return;
      }
      setExpenses((prev) => [data.expense, ...prev]);
      setTitle("");
      setAmountStr("");
      router.refresh();
    } catch {
      setError("Network error while saving expense.");
    } finally {
      setSaving(false);
    }
  };

  const openEditModal = (exp: ExpenseDTO) => {
    setEditing(exp);
    setEditCat(exp.category);
    setEditTitle(exp.title);
    setEditAccount(methodToAccount(exp.paymentMethod));
    setEditAmountStr(String(exp.amount));
    setEditError(null);
  };

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setEditError(null);
    setSaving(true);
    try {
      const res = await fetch(`/api/workspaces/${workspaceId}/expenses/${editing.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          category: editCat,
          title: editTitle,
          account: editAccount,
          amountPkr: Number(editAmountStr || 0),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setEditError(data.error ?? "Unable to update expense.");
        return;
      }
      setExpenses((prev) =>
        prev.map((item) => (item.id === editing.id ? data.expense : item))
      );
      setEditing(null);
      router.refresh();
    } catch {
      setEditError("Network error while updating expense.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[var(--text-primary)]">
            Expenses
          </h1>
          <p className="text-xs text-[var(--text-muted)]">
            Quick-log operating expenses and automatically post OUT entries to the Transaction Ledger.
          </p>
        </div>

        <Badge tone="negative" className="px-3 py-1 text-xs tabular-nums">
          Total Logged: {formatPkr(totalExpenses)}
        </Badge>
      </div>

      {/* Compact Quick-Entry Bar */}
      <Card>
        <CardHeader>
          <CardTitle>Quick Expense Entry</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSave} className="space-y-3">
            {error ? (
              <div className="rounded-[8px] border border-[var(--semantic-negative)] bg-[var(--semantic-negative-soft)] px-3 py-2 text-xs text-[var(--semantic-negative)]">
                {error}
              </div>
            ) : null}

            <div className="grid gap-3 sm:grid-cols-12">
              <div className="space-y-1.5 sm:col-span-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-[var(--text-primary)]">
                    Category
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowAddCategory((v) => !v)}
                    className="text-xs font-semibold text-[var(--accent-primary)] hover:underline cursor-pointer"
                  >
                    + New Category
                  </button>
                </div>
                <Select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                >
                  {categories.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </Select>
                {showAddCategory && !editing ? (
                  <div className="flex gap-1.5 rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-subtle)] p-2">
                    <Input
                      placeholder="New category name"
                      value={newCategoryName}
                      onChange={(e) => setNewCategoryName(e.target.value)}
                    />
                    <Button
                      size="sm"
                      type="button"
                      onClick={() => handleAddCategory("create")}
                    >
                      Add
                    </Button>
                  </div>
                ) : null}
              </div>

              <div className="sm:col-span-4">
                <Input
                  label="Note / Description (Optional)"
                  placeholder="e.g. Monthly WAPDA bill"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </div>

              <div className="sm:col-span-2">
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
              </div>

              <div className="sm:col-span-2">
                <Input
                  label="Amount (Rs.)"
                  type="number"
                  min="1"
                  step="0.01"
                  placeholder="0"
                  value={amountStr}
                  onChange={(e) => setAmountStr(e.target.value)}
                  required
                />
              </div>

              <div className="flex items-end sm:col-span-1">
                <Button type="submit" fullWidth disabled={saving}>
                  {saving ? "..." : "Save"}
                </Button>
              </div>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Expense History Table */}
      <TableContainer>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Date</TableHead>
              <TableHead>Category</TableHead>
              <TableHead>Note</TableHead>
              <TableHead>Method</TableHead>
              <TableHead numeric>Amount (PKR)</TableHead>
              <TableHead className="text-right">Action</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {expenses.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="text-center text-xs text-[var(--text-muted)]">
                  No expenses logged yet.
                </TableCell>
              </TableRow>
            ) : (
              expenses.map((exp) => (
                <TableRow key={exp.id}>
                  <TableCell className="text-xs text-[var(--text-muted)] tabular-nums">
                    {new Date(exp.expenseDate).toLocaleDateString("en-PK")}
                  </TableCell>
                  <TableCell>
                    <Badge tone="default">{exp.category}</Badge>
                  </TableCell>
                  <TableCell className="font-medium">
                    {exp.title || "—"}
                  </TableCell>
                  <TableCell className="text-xs text-[var(--text-muted)]">
                    {exp.paymentMethod}
                  </TableCell>
                  <TableCell numeric className="text-[var(--semantic-negative)]">
                    -{formatPkr(exp.amount)}
                  </TableCell>
                  <TableCell className="text-right">
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => openEditModal(exp)}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      <span>Edit</span>
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </TableContainer>

      {/* Edit Expense Modal */}
      {editing ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4">
          <Card className="w-full max-w-md">
            <CardHeader>
              <CardTitle>Edit Expense</CardTitle>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="rounded-[6px] border border-[var(--border-default)] p-1 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleUpdate} className="space-y-4">
                {editError ? (
                  <div className="rounded-[8px] border border-[var(--semantic-negative)] bg-[var(--semantic-negative-soft)] px-3 py-2 text-xs text-[var(--semantic-negative)]">
                    {editError}
                  </div>
                ) : null}

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-[var(--text-primary)]">
                      Category
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowAddCategory((v) => !v)}
                      className="text-xs font-semibold text-[var(--accent-primary)] hover:underline cursor-pointer"
                    >
                      + New Category
                    </button>
                  </div>
                  <Select
                    value={editCat}
                    onChange={(e) => setEditCat(e.target.value)}
                  >
                    {categories.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </Select>
                  {showAddCategory && editing ? (
                    <div className="flex gap-1.5 rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-subtle)] p-2">
                      <Input
                        placeholder="New category name"
                        value={newCategoryName}
                        onChange={(e) => setNewCategoryName(e.target.value)}
                      />
                      <Button
                        size="sm"
                        type="button"
                        onClick={() => handleAddCategory("edit")}
                      >
                        Add
                      </Button>
                    </div>
                  ) : null}
                </div>

                <Input
                  label="Note / Description (Optional)"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                />

                <div className="grid grid-cols-2 gap-3">
                  <Select
                    label="Account"
                    value={editAccount}
                    onChange={(e) =>
                      setEditAccount(
                        e.target.value as "CASH" | "RAAST_BANK" | "EASYPAISA_JAZZCASH"
                      )
                    }
                  >
                    <option value="CASH">Cash</option>
                    <option value="RAAST_BANK">Raast / Bank</option>
                    <option value="EASYPAISA_JAZZCASH">EasyPaisa / JazzCash</option>
                  </Select>

                  <Input
                    label="Amount (Rs.)"
                    type="number"
                    min="1"
                    step="0.01"
                    value={editAmountStr}
                    onChange={(e) => setEditAmountStr(e.target.value)}
                    required
                  />
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <Button variant="secondary" onClick={() => setEditing(null)}>
                    Cancel
                  </Button>
                  <Button type="submit" disabled={saving}>
                    {saving ? "Updating..." : "Update Expense"}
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
