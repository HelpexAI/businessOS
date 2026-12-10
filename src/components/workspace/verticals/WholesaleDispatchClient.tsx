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

interface ChallanDTO {
  id: string;
  challanNo: string;
  challanType: string;
  routeName: string;
  partyName: string;
  vehicleNo: string | null;
  driverName: string | null;
  creditAmount: number;
  status: string;
  createdAt: string;
}

export function WholesaleDispatchClient({
  workspaceId,
  initialChallans,
  routes,
  parties,
}: {
  workspaceId: string;
  initialChallans: ChallanDTO[];
  routes: Array<{ id: string; name: string }>;
  parties: Array<{ id: string; name: string }>;
}) {
  const [challans, setChallans] = useSyncedState<ChallanDTO[]>(initialChallans);
  const [challanType, setChallanType] = useState<"DISPATCH" | "SALES_RETURN">("DISPATCH");
  const [routeId, setRouteId] = useState("");
  const [partyId, setPartyId] = useState("");
  const [vehicleNo, setVehicleNo] = useState("");
  const [driverName, setDriverName] = useState("");
  const [creditAmount, setCreditAmount] = useState("0");
  const [saving, setSaving] = useState(false);

  const reload = async () => {
    const res = await fetch(`/api/workspaces/${workspaceId}/dispatch`);
    if (res.ok) {
      const data = await res.json();
      setChallans(data.challans ?? []);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch(`/api/workspaces/${workspaceId}/dispatch`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          challanType,
          salesRouteId: routeId,
          partyId,
          vehicleNo,
          driverName,
          creditAmount: Number(creditAmount || 0),
        }),
      });
      if (res.ok) {
        await reload();
        setVehicleNo("");
        setDriverName("");
        setCreditAmount("0");
      }
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (id: string, status: string) => {
    await fetch(`/api/workspaces/${workspaceId}/dispatch`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status }),
    });
    await reload();
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-[var(--text-primary)]">
          Dispatch &amp; Returns
        </h1>
        <p className="text-xs text-[var(--text-muted)]">
          Issue delivery challans / gate passes and record customer sales returns or credit notes.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Create Challan / Return Note</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="grid gap-3 sm:grid-cols-12">
            <div className="sm:col-span-2">
              <Select
                label="Type"
                value={challanType}
                onChange={(e) =>
                  setChallanType(e.target.value as "DISPATCH" | "SALES_RETURN")
                }
              >
                <option value="DISPATCH">Delivery Challan</option>
                <option value="SALES_RETURN">Sales Return</option>
              </Select>
            </div>
            <div className="sm:col-span-2">
              <Select
                label="Route"
                value={routeId}
                onChange={(e) => setRouteId(e.target.value)}
              >
                <option value="">Any Route</option>
                {routes.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </Select>
            </div>
            <div className="sm:col-span-2">
              <Select
                label="Party"
                value={partyId}
                onChange={(e) => setPartyId(e.target.value)}
              >
                <option value="">General</option>
                {parties.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </Select>
            </div>
            <div className="sm:col-span-2">
              <Input
                label="Vehicle #"
                placeholder="LEB-4410"
                value={vehicleNo}
                onChange={(e) => setVehicleNo(e.target.value)}
              />
            </div>
            <div className="sm:col-span-2">
              <Input
                label={challanType === "SALES_RETURN" ? "Credit Note (Rs.)" : "Driver"}
                placeholder={challanType === "SALES_RETURN" ? "0" : "Driver Name"}
                value={challanType === "SALES_RETURN" ? creditAmount : driverName}
                onChange={(e) =>
                  challanType === "SALES_RETURN"
                    ? setCreditAmount(e.target.value)
                    : setDriverName(e.target.value)
                }
              />
            </div>
            <div className="flex items-end sm:col-span-2">
              <Button type="submit" fullWidth disabled={saving}>
                {saving ? "Saving..." : "Issue"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <TableContainer>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Challan #</TableHead>
              <TableHead>Type</TableHead>
              <TableHead>Route</TableHead>
              <TableHead>Party</TableHead>
              <TableHead>Vehicle / Driver</TableHead>
              <TableHead numeric>Credit Note</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Action</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {challans.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8} className="text-center text-xs text-[var(--text-muted)]">
                  No challans or returns issued yet.
                </TableCell>
              </TableRow>
            ) : (
              challans.map((c) => (
                <TableRow key={c.id}>
                  <TableCell className="font-semibold tabular-nums">{c.challanNo}</TableCell>
                  <TableCell>
                    <Badge tone={c.challanType === "SALES_RETURN" ? "warning" : "accent"}>
                      {c.challanType}
                    </Badge>
                  </TableCell>
                  <TableCell>{c.routeName}</TableCell>
                  <TableCell>{c.partyName}</TableCell>
                  <TableCell className="text-xs text-[var(--text-muted)]">
                    {[c.vehicleNo, c.driverName].filter(Boolean).join(" • ") || "—"}
                  </TableCell>
                  <TableCell numeric>{formatPkr(c.creditAmount)}</TableCell>
                  <TableCell>
                    <Badge tone={c.status === "DELIVERED" ? "positive" : "default"}>
                      {c.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <select
                      value={c.status}
                      onChange={(e) => void handleStatusChange(c.id, e.target.value)}
                      className="h-7 rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-card)] px-2 text-xs"
                    >
                      <option value="PACKED">Packed</option>
                      <option value="DISPATCHED">Dispatched</option>
                      <option value="DELIVERED">Delivered</option>
                      <option value="RETURNED">Returned</option>
                    </select>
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
