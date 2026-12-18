"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Search, Trash2, X } from "lucide-react";
import { useAutoDismissState } from "@/hooks/useAutoDismissState";
import { useSyncedState } from "@/hooks/useSyncedState";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Select,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui";

export interface AdminUserDTO {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
  isSuperAdmin: boolean;
  isActive: boolean;
  workspaceCount: number;
  workspaceNames: string[];
}

export function AdminUsersClient({
  initialUsers,
}: {
  initialUsers: AdminUserDTO[];
}) {
  const router = useRouter();
  const [users, setUsers] = useSyncedState<AdminUserDTO[]>(initialUsers);
  const [search, setSearch] = useState("");
  const [accountScope, setAccountScope] = useState<"ALL" | "SINGLE" | "MULTI">("ALL");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteUser, setConfirmDeleteUser] = useState<AdminUserDTO | null>(null);
  const [notice, setNotice] = useAutoDismissState(null, 4000);
  const [error, setError] = useAutoDismissState(null, 4500);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      if (accountScope === "SINGLE" && u.workspaceCount !== 1) return false;
      if (accountScope === "MULTI" && u.workspaceCount <= 1) return false;
      if (!q) return true;
      return (
        u.fullName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        (u.phone?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [users, search, accountScope]);

  const toggleActive = async (user: AdminUserDTO) => {
    if (user.isSuperAdmin) return;
    setNotice(null);
    setError(null);
    setBusyId(user.id);
    try {
      const res = await fetch("/api/admin/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: user.id, isActive: !user.isActive }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Unable to update user status.");
        return;
      }
      setUsers((prev) =>
        prev.map((u) =>
          u.id === user.id ? { ...u, isActive: !u.isActive } : u
        )
      );
      setNotice(
        `${user.fullName} ${!user.isActive ? "activated" : "suspended"}.`
      );
      router.refresh();
    } catch {
      setError("Network error while updating user status.");
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteUser = async () => {
    if (!confirmDeleteUser) return;
    const target = confirmDeleteUser;
    setNotice(null);
    setError(null);
    setBusyId(target.id);
    try {
      const res = await fetch("/api/admin/users", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: target.id }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Unable to delete user account.");
        return;
      }
      setUsers((prev) => prev.filter((u) => u.id !== target.id));
      setConfirmDeleteUser(null);
      setNotice(
        `Deleted ${target.fullName} (${target.email}) along with ${data.deletedWorkspacesCount ?? 0} owned workspace(s) and all associated data.`
      );
      router.refresh();
    } catch {
      setError("Network error while deleting user account.");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-[var(--text-primary)]">
          Users &amp; Multi-Workspace Accounts
        </h1>
        <p className="text-xs text-[var(--text-muted)]">
          Audit single-business and multi-workspace owner/staff accounts across the platform.
        </p>
      </div>

      {notice ? (
        <div className="rounded-[8px] border border-[var(--semantic-positive)] bg-[var(--semantic-positive-soft)] px-3 py-2 text-xs font-medium text-[var(--semantic-positive)]">
          {notice}
        </div>
      ) : null}
      {error ? (
        <div className="rounded-[8px] border border-[var(--semantic-negative)] bg-[var(--semantic-negative-soft)] px-3 py-2 text-xs font-medium text-[var(--semantic-negative)]">
          {error}
        </div>
      ) : null}

      <Card>
        <CardContent className="grid gap-3 p-4 sm:grid-cols-2">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[var(--text-muted)]"
              strokeWidth={1.75}
            />
            <input
              type="text"
              placeholder="Search name, email, or phone..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-9 w-full rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-card)] pl-9 pr-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none"
            />
          </div>

          <Select
            value={accountScope}
            onChange={(e) =>
              setAccountScope(e.target.value as "ALL" | "SINGLE" | "MULTI")
            }
          >
            <option value="ALL">All Accounts</option>
            <option value="SINGLE">Single-Workspace Accounts</option>
            <option value="MULTI">Multi-Workspace Accounts (2+)</option>
          </Select>
        </CardContent>
      </Card>

      <TableContainer>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>User ID</TableHead>
              <TableHead>Name</TableHead>
              <TableHead>Email</TableHead>
              <TableHead>Phone</TableHead>
              <TableHead numeric>Workspaces</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Action</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="text-center text-xs text-[var(--text-muted)]">
                  No user accounts match the current filters.
                </TableCell>
              </TableRow>
            ) : (
              filtered.map((u) => (
                <TableRow key={u.id}>
                  <TableCell className="font-mono text-xs text-[var(--text-muted)] tabular-nums">
                    {u.id.slice(0, 8)}
                  </TableCell>
                  <TableCell className="font-semibold">
                    {u.fullName}
                    {u.isSuperAdmin ? (
                      <Badge tone="accent" className="ml-2">
                        Admin
                      </Badge>
                    ) : null}
                  </TableCell>
                  <TableCell className="text-xs text-[var(--text-muted)]">{u.email}</TableCell>
                  <TableCell className="text-xs tabular-nums">{u.phone ?? "—"}</TableCell>
                  <TableCell numeric>
                    <span className="font-semibold tabular-nums">{u.workspaceCount}</span>
                    {u.workspaceNames.length > 0 ? (
                      <span className="ml-1.5 text-[11px] text-[var(--text-muted)]">
                        ({u.workspaceNames.slice(0, 2).join(", ")}
                        {u.workspaceNames.length > 2 ? "..." : ""})
                      </span>
                    ) : null}
                  </TableCell>
                  <TableCell>
                    <Badge tone={u.isActive ? "positive" : "negative"}>
                      {u.isActive ? "Active" : "Suspended"}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    {!u.isSuperAdmin ? (
                      <div className="inline-flex items-center justify-end gap-1.5">
                        <Button
                          size="sm"
                          variant="secondary"
                          disabled={busyId === u.id}
                          onClick={() => void toggleActive(u)}
                        >
                          {u.isActive ? "Suspend" : "Activate"}
                        </Button>
                        <Button
                          size="sm"
                          variant="danger"
                          disabled={busyId === u.id}
                          onClick={() => setConfirmDeleteUser(u)}
                        >
                          <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                          <span>Delete</span>
                        </Button>
                      </div>
                    ) : null}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </TableContainer>

      {confirmDeleteUser ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <Card className="w-full max-w-md">
            <CardHeader>
              <div>
                <CardTitle className="text-base">Delete User &amp; All Workspace Data</CardTitle>
                <CardDescription>
                  This action permanently deletes the account and cannot be undone.
                </CardDescription>
              </div>
              <button
                type="button"
                onClick={() => setConfirmDeleteUser(null)}
                className="rounded-[6px] border border-[var(--border-default)] p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                <X className="h-4 w-4" strokeWidth={1.75} />
              </button>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="rounded-[8px] border border-[var(--semantic-negative)] bg-[var(--semantic-negative-soft)] p-3 text-xs text-[var(--semantic-negative)]">
                Deleting <span className="font-semibold">{confirmDeleteUser.fullName}</span> (
                {confirmDeleteUser.email}) will permanently remove{" "}
                <span className="font-semibold tabular-nums">
                  {confirmDeleteUser.workspaceNames.length}
                </span>{" "}
                owned workspace(s) and all associated sales, invoices, inventory, khata,
                batches, properties, expenses, and transactions.
              </div>

              {confirmDeleteUser.workspaceNames.length > 0 ? (
                <div className="rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-subtle)] p-3 text-xs">
                  <p className="font-semibold text-[var(--text-primary)]">
                    Owned Workspaces to be Deleted:
                  </p>
                  <p className="mt-1 text-[var(--text-muted)]">
                    {confirmDeleteUser.workspaceNames.join(", ")}
                  </p>
                </div>
              ) : null}

              <div className="flex items-center justify-end gap-2 border-t border-[var(--border-default)] pt-3">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setConfirmDeleteUser(null)}
                  disabled={busyId === confirmDeleteUser.id}
                >
                  Cancel
                </Button>
                <Button
                  variant="danger"
                  size="sm"
                  disabled={busyId === confirmDeleteUser.id}
                  onClick={() => void handleDeleteUser()}
                >
                  {busyId === confirmDeleteUser.id
                    ? "Deleting Everything..."
                    : "Permanently Delete User"}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      ) : null}
    </div>
  );
}
