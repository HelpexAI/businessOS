"use client";

import React, { useMemo, useState } from "react";
import { Plus, Search, X } from "lucide-react";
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

export interface AdminWorkspaceDTO {
  id: string;
  name: string;
  businessType: BusinessType;
  ownerEmail: string;
  city: string | null;
  subscriptionStatus: string;
  monthlyPricePkr: number;
}

export function AdminWorkspacesClient({
  initialWorkspaces,
}: {
  initialWorkspaces: AdminWorkspaceDTO[];
}) {
  const [workspaces, setWorkspaces] =
    useSyncedState<AdminWorkspaceDTO[]>(initialWorkspaces);
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");

  const [modalOpen, setModalOpen] = useState(false);
  const [businessName, setBusinessName] = useState("");
  const [businessType, setBusinessType] = useState<BusinessType>("KIRYANA");
  const [ownerEmail, setOwnerEmail] = useState("");
  const [ownerName, setOwnerName] = useState("");
  const [city, setCity] = useState("");
  const [subStatus, setSubStatus] = useState<"TRIAL" | "ACTIVE">("TRIAL");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return workspaces.filter((ws) => {
      if (typeFilter !== "ALL" && ws.businessType !== typeFilter) return false;
      if (statusFilter !== "ALL" && ws.subscriptionStatus !== statusFilter)
        return false;
      if (!q) return true;
      return (
        ws.name.toLowerCase().includes(q) ||
        ws.id.toLowerCase().includes(q) ||
        ws.ownerEmail.toLowerCase().includes(q) ||
        (ws.city?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [workspaces, search, typeFilter, statusFilter]);

  const handleProvision = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const res = await fetch("/api/admin/workspaces", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          businessName,
          businessType,
          ownerEmail,
          ownerName: ownerName || "Business Owner",
          city,
          subscriptionStatus: subStatus,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Unable to provision workspace.");
        return;
      }
      setWorkspaces((prev) => [data.workspace, ...prev]);
      setModalOpen(false);
      setBusinessName("");
      setOwnerEmail("");
      setOwnerName("");
      setCity("");
    } catch {
      setError("Network error while provisioning workspace.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[var(--text-primary)]">
            Workspaces Directory
          </h1>
          <p className="text-xs text-[var(--text-muted)]">
            Inspect or provision isolated business workspaces across all 5 verticals.
          </p>
        </div>

        <Button onClick={() => setModalOpen(true)}>
          <Plus className="h-4 w-4" strokeWidth={2} />
          <span>+ Provision Workspace</span>
        </Button>
      </div>

      <Card>
        <CardContent className="grid gap-3 p-4 sm:grid-cols-3">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[var(--text-muted)]"
              strokeWidth={1.75}
            />
            <input
              type="text"
              placeholder="Search name, ID, email, or city..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-9 w-full rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-card)] pl-9 pr-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none"
            />
          </div>

          <Select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
          >
            <option value="ALL">All Business Types</option>
            <option value="KIRYANA">Kiryana &amp; Retail</option>
            <option value="MEDICAL">Medical Store</option>
            <option value="ELECTRONICS">Electronics</option>
            <option value="WHOLESALE">Wholesale Dealer</option>
            <option value="REAL_ESTATE">Real Estate &amp; Rent</option>
          </Select>

          <Select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="ALL">All Statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="TRIAL">Trial</option>
            <option value="PAST_DUE">Past Due</option>
            <option value="SUSPENDED">Suspended</option>
          </Select>
        </CardContent>
      </Card>

      <TableContainer>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Workspace ID</TableHead>
              <TableHead>Business Name</TableHead>
              <TableHead>Type</TableHead>
              <TableHead>Owner Email</TableHead>
              <TableHead>City</TableHead>
              <TableHead>Status</TableHead>
              <TableHead numeric>Monthly Plan</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="text-center text-xs text-[var(--text-muted)]">
                  No workspaces match the selected filters.
                </TableCell>
              </TableRow>
            ) : (
              filtered.map((ws) => (
                <TableRow key={ws.id}>
                  <TableCell className="font-mono text-xs text-[var(--text-muted)] tabular-nums">
                    {ws.id.slice(0, 8)}
                  </TableCell>
                  <TableCell className="font-semibold">{ws.name}</TableCell>
                  <TableCell>
                    <Badge tone="accent">
                      {BUSINESS_TYPE_META[ws.businessType].shortLabel}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-xs text-[var(--text-muted)]">
                    {ws.ownerEmail}
                  </TableCell>
                  <TableCell className="text-xs">{ws.city ?? "—"}</TableCell>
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
                  <TableCell numeric>{formatPkr(ws.monthlyPricePkr)}/mo</TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </TableContainer>

      {modalOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4">
          <Card className="w-full max-w-lg">
            <CardHeader>
              <CardTitle>Provision New Workspace</CardTitle>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-[6px] border border-[var(--border-default)] p-1 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleProvision} className="space-y-3">
                {error ? (
                  <div className="rounded-[8px] border border-[var(--semantic-negative)] bg-[var(--semantic-negative-soft)] px-3 py-2 text-xs text-[var(--semantic-negative)]">
                    {error}
                  </div>
                ) : null}

                <div className="grid gap-3 sm:grid-cols-2">
                  <Input
                    label="Business Name"
                    placeholder="Crescent Pharmacy"
                    value={businessName}
                    onChange={(e) => setBusinessName(e.target.value)}
                    required
                  />
                  <Select
                    label="Business Type"
                    value={businessType}
                    onChange={(e) => setBusinessType(e.target.value as BusinessType)}
                  >
                    <option value="KIRYANA">Kiryana &amp; Retail (Rs. 2,000)</option>
                    <option value="MEDICAL">Medical Store (Rs. 3,000)</option>
                    <option value="ELECTRONICS">Electronics (Rs. 3,000)</option>
                    <option value="WHOLESALE">Wholesale Dealer (Rs. 4,500)</option>
                    <option value="REAL_ESTATE">Real Estate &amp; Rent (Rs. 4,500)</option>
                  </Select>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <Input
                    label="Owner Email"
                    type="email"
                    placeholder="owner@business.pk"
                    value={ownerEmail}
                    onChange={(e) => setOwnerEmail(e.target.value)}
                    required
                  />
                  <Input
                    label="Owner Name (if new user)"
                    placeholder="Muhammad Tariq"
                    value={ownerName}
                    onChange={(e) => setOwnerName(e.target.value)}
                  />
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <Input
                    label="City"
                    placeholder="Lahore"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                  />
                  <Select
                    label="Initial Status"
                    value={subStatus}
                    onChange={(e) => setSubStatus(e.target.value as "TRIAL" | "ACTIVE")}
                  >
                    <option value="TRIAL">60-Day Free Trial</option>
                    <option value="ACTIVE">Active Paid</option>
                  </Select>
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <Button variant="secondary" onClick={() => setModalOpen(false)}>
                    Cancel
                  </Button>
                  <Button type="submit" disabled={saving}>
                    {saving ? "Provisioning..." : "Provision Workspace"}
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
