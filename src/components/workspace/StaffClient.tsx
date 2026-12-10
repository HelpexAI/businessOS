"use client";

import React, { useState } from "react";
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

export const PERMISSION_OPTIONS = [
  { key: "POS", label: "Sales POS" },
  { key: "INVENTORY_EDIT", label: "Inventory Edit" },
  { key: "PURCHASES", label: "Purchase Bills" },
  { key: "KHATA_RECOVERY", label: "Khata Recovery" },
  { key: "EXPENSES", label: "Add Expenses" },
  { key: "REPORTS", label: "View Reports" },
] as const;

interface StaffMemberDTO {
  id: string;
  userId: string;
  fullName: string;
  email: string;
  role: string;
  permissions: string[];
  isActive: boolean;
}

export function StaffClient({
  workspaceId,
  initialStaff,
}: {
  workspaceId: string;
  initialStaff: StaffMemberDTO[];
}) {
  const [staff, setStaff] = useSyncedState<StaffMemberDTO[]>(initialStaff);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<"MANAGER" | "CASHIER" | "STOREKEEPER" | "RECOVERY_AGENT">(
    "CASHIER"
  );
  const [selectedPerms, setSelectedPerms] = useState<string[]>(["POS", "KHATA_RECOVERY"]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useAutoDismissState(null, 4500);

  const togglePerm = (key: string) => {
    setSelectedPerms((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const handleAddStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const res = await fetch(`/api/workspaces/${workspaceId}/staff`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName,
          email,
          password: password || "Staff123!",
          role,
          permissions: selectedPerms,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Unable to add staff member.");
        return;
      }
      setStaff((prev) => {
        const exists = prev.some((s) => s.id === data.staff.id);
        return exists
          ? prev.map((s) => (s.id === data.staff.id ? data.staff : s))
          : [...prev, data.staff];
      });
      setFullName("");
      setEmail("");
      setPassword("");
    } finally {
      setSaving(false);
    }
  };

  const toggleMemberPermission = async (member: StaffMemberDTO, permKey: string) => {
    if (member.role === "OWNER") return;
    const nextPerms = member.permissions.includes(permKey)
      ? member.permissions.filter((p) => p !== permKey)
      : [...member.permissions, permKey];

    setStaff((prev) =>
      prev.map((m) => (m.id === member.id ? { ...m, permissions: nextPerms } : m))
    );

    await fetch(`/api/workspaces/${workspaceId}/staff`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        staffId: member.id,
        role: member.role,
        permissions: nextPerms,
        isActive: member.isActive,
      }),
    });
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-[var(--text-primary)]">
          Staff &amp; Role Permissions
        </h1>
        <p className="text-xs text-[var(--text-muted)]">
          Invite Managers, Cashiers, Storekeepers, and Recovery Agents with scoped RBAC permissions.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Add / Invite Staff Member</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleAddStaff} className="space-y-4">
            {error ? (
              <div className="rounded-[8px] border border-[var(--semantic-negative)] bg-[var(--semantic-negative-soft)] px-3 py-2 text-xs text-[var(--semantic-negative)]">
                {error}
              </div>
            ) : null}

            <div className="grid gap-3 sm:grid-cols-4">
              <Input
                label="Full Name"
                placeholder="Usman Ali"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
              />
              <Input
                label="Email"
                type="email"
                placeholder="usman@businessos.pk"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
              <Input
                label="Initial Password"
                type="password"
                placeholder="Staff123!"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <Select
                label="Role"
                value={role}
                onChange={(e) =>
                  setRole(
                    e.target.value as
                      | "MANAGER"
                      | "CASHIER"
                      | "STOREKEEPER"
                      | "RECOVERY_AGENT"
                  )
                }
              >
                <option value="MANAGER">Manager</option>
                <option value="CASHIER">Cashier</option>
                <option value="STOREKEEPER">Storekeeper</option>
                <option value="RECOVERY_AGENT">Recovery Agent</option>
              </Select>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold text-[var(--text-primary)]">
                Role Permissions
              </p>
              <div className="flex flex-wrap gap-3">
                {PERMISSION_OPTIONS.map((opt) => (
                  <label
                    key={opt.key}
                    className="inline-flex items-center gap-2 rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-subtle)] px-3 py-1.5 text-xs cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={selectedPerms.includes(opt.key)}
                      onChange={() => togglePerm(opt.key)}
                      className="h-3.5 w-3.5 accent-[var(--accent-primary)]"
                    />
                    <span>{opt.label}</span>
                  </label>
                ))}
              </div>
            </div>

            <div className="flex justify-end">
              <Button type="submit" disabled={saving}>
                {saving ? "Saving..." : "Save Staff Member"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <TableContainer>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Staff Member</TableHead>
              <TableHead>Role</TableHead>
              {PERMISSION_OPTIONS.map((p) => (
                <TableHead key={p.key} className="text-center">
                  {p.label}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {staff.map((m) => (
              <TableRow key={m.id}>
                <TableCell>
                  <p className="font-semibold">{m.fullName}</p>
                  <p className="text-[11px] text-[var(--text-muted)]">{m.email}</p>
                </TableCell>
                <TableCell>
                  <Badge tone={m.role === "OWNER" ? "accent" : "default"}>{m.role}</Badge>
                </TableCell>
                {PERMISSION_OPTIONS.map((p) => {
                  const has = m.role === "OWNER" || m.permissions.includes("*") || m.permissions.includes(p.key);
                  return (
                    <TableCell key={p.key} className="text-center">
                      <input
                        type="checkbox"
                        checked={has}
                        disabled={m.role === "OWNER"}
                        onChange={() => void toggleMemberPermission(m, p.key)}
                        className="h-4 w-4 accent-[var(--accent-primary)] cursor-pointer disabled:cursor-default"
                      />
                    </TableCell>
                  );
                })}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
    </div>
  );
}
