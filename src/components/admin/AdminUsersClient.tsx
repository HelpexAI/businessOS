"use client";

import React, { useMemo, useState } from "react";
import { useSyncedState } from "@/hooks/useSyncedState";
import { Search } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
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
  const [users, setUsers] = useSyncedState<AdminUserDTO[]>(initialUsers);
  const [search, setSearch] = useState("");
  const [accountScope, setAccountScope] = useState<"ALL" | "SINGLE" | "MULTI">("ALL");
  const [busyId, setBusyId] = useState<string | null>(null);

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
    setBusyId(user.id);
    try {
      const res = await fetch("/api/admin/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: user.id, isActive: !user.isActive }),
      });
      if (res.ok) {
        setUsers((prev) =>
          prev.map((u) =>
            u.id === user.id ? { ...u, isActive: !u.isActive } : u
          )
        );
      }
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
                      <Button
                        size="sm"
                        variant="secondary"
                        disabled={busyId === u.id}
                        onClick={() => void toggleActive(u)}
                      >
                        {u.isActive ? "Suspend" : "Activate"}
                      </Button>
                    ) : null}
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
