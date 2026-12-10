"use client";

import React, { useState } from "react";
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

interface RouteDTO {
  id: string;
  routeName: string;
  areaCoverage: string | null;
  assignedRep: string | null;
  visitDay: string | null;
  creditLimit: number;
  dueBalance: number;
}

export function WholesaleRoutesClient({
  workspaceId,
  initialRoutes,
}: {
  workspaceId: string;
  initialRoutes: RouteDTO[];
}) {
  const [routes, setRoutes] = useSyncedState<RouteDTO[]>(initialRoutes);
  const [routeName, setRouteName] = useState("");
  const [assignedRep, setAssignedRep] = useState("");
  const [areaCoverage, setAreaCoverage] = useState("");
  const [creditLimit, setCreditLimit] = useState("200000");
  const [dueBalance, setDueBalance] = useState("0");

  // Recovery form
  const [recoveryRouteId, setRecoveryRouteId] = useState(initialRoutes[0]?.id ?? "");
  const [recoveryAmt, setRecoveryAmt] = useState("");
  const [account, setAccount] = useState<"CASH" | "RAAST_BANK" | "EASYPAISA_JAZZCASH">("CASH");

  const [saving, setSaving] = useState(false);

  const reload = async () => {
    const res = await fetch(`/api/workspaces/${workspaceId}/routes`);
    if (res.ok) {
      const data = await res.json();
      setRoutes(data.routes ?? []);
    }
  };

  const handleCreateRoute = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch(`/api/workspaces/${workspaceId}/routes`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "CREATE_ROUTE",
          routeName,
          assignedRep,
          areaCoverage,
          creditLimit: Number(creditLimit || 0),
          dueBalance: Number(dueBalance || 0),
        }),
      });
      if (res.ok) {
        await reload();
        setRouteName("");
        setAssignedRep("");
        setAreaCoverage("");
      }
    } finally {
      setSaving(false);
    }
  };

  const handleLogRecovery = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!recoveryRouteId) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/workspaces/${workspaceId}/routes`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "LOG_RECOVERY",
          routeId: recoveryRouteId,
          amountPkr: Number(recoveryAmt || 0),
          account,
        }),
      });
      if (res.ok) {
        await reload();
        setRecoveryAmt("");
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-[var(--text-primary)]">
          Routes &amp; Recovery
        </h1>
        <p className="text-xs text-[var(--text-muted)]">
          Market routes, assigned salesmen, credit limits vs. due balances, and field recovery posting.
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Add Sales Route</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreateRoute} className="grid gap-3 sm:grid-cols-2">
              <Input
                label="Route Name"
                placeholder="Shahdara Market"
                value={routeName}
                onChange={(e) => setRouteName(e.target.value)}
                required
              />
              <Input
                label="Assigned Salesman"
                placeholder="Bilal Ahmed"
                value={assignedRep}
                onChange={(e) => setAssignedRep(e.target.value)}
              />
              <Input
                label="Area Coverage"
                placeholder="GT Road / Ravi"
                value={areaCoverage}
                onChange={(e) => setAreaCoverage(e.target.value)}
              />
              <Input
                label="Credit Limit (Rs.)"
                type="number"
                value={creditLimit}
                onChange={(e) => setCreditLimit(e.target.value)}
              />
              <Input
                label="Opening Due (Rs.)"
                type="number"
                value={dueBalance}
                onChange={(e) => setDueBalance(e.target.value)}
              />
              <div className="flex items-end">
                <Button type="submit" fullWidth disabled={saving}>
                  Save Route
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Log Field Recovery</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleLogRecovery} className="grid gap-3 sm:grid-cols-2">
              <Select
                label="Route"
                value={recoveryRouteId}
                onChange={(e) => setRecoveryRouteId(e.target.value)}
              >
                <option value="">Select Route...</option>
                {routes.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.routeName} ({formatPkr(r.dueBalance)} due)
                  </option>
                ))}
              </Select>
              <Input
                label="Recovered Amount (Rs.)"
                type="number"
                min="1"
                value={recoveryAmt}
                onChange={(e) => setRecoveryAmt(e.target.value)}
                required
              />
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
              <div className="flex items-end">
                <Button type="submit" fullWidth disabled={saving || routes.length === 0}>
                  Post Recovery
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>

      <TableContainer>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Route</TableHead>
              <TableHead>Area</TableHead>
              <TableHead>Salesman</TableHead>
              <TableHead numeric>Credit Limit</TableHead>
              <TableHead numeric>Due Balance</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {routes.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="text-center text-xs text-[var(--text-muted)]">
                  No sales routes configured yet.
                </TableCell>
              </TableRow>
            ) : (
              routes.map((r) => {
                const overLimit = r.creditLimit > 0 && r.dueBalance > r.creditLimit;
                return (
                  <TableRow key={r.id}>
                    <TableCell className="font-semibold">{r.routeName}</TableCell>
                    <TableCell className="text-xs text-[var(--text-muted)]">
                      {r.areaCoverage ?? "—"}
                    </TableCell>
                    <TableCell>{r.assignedRep ?? "—"}</TableCell>
                    <TableCell numeric>{formatPkr(r.creditLimit)}</TableCell>
                    <TableCell numeric>{formatPkr(r.dueBalance)}</TableCell>
                    <TableCell>
                      <Badge tone={overLimit ? "negative" : "positive"}>
                        {overLimit ? "Over Limit" : "Within Limit"}
                      </Badge>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </TableContainer>
    </div>
  );
}
