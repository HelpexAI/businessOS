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

interface GodownDTO {
  id: string;
  name: string;
  code: string;
  location: string | null;
  managerName: string | null;
}

interface TransferDTO {
  id: string;
  fromGodownName: string;
  toGodownName: string;
  itemName: string;
  quantity: number;
  status: string;
  transferredAt: string;
}

export function WholesaleGodownsClient({
  workspaceId,
  initialGodowns,
  initialTransfers,
  items,
}: {
  workspaceId: string;
  initialGodowns: GodownDTO[];
  initialTransfers: TransferDTO[];
  items: Array<{ id: string; name: string }>;
}) {
  const [godowns, setGodowns] = useSyncedState<GodownDTO[]>(initialGodowns);
  const [transfers, setTransfers] = useSyncedState<TransferDTO[]>(initialTransfers);

  // Add Godown
  const [gName, setGName] = useState("");
  const [gCode, setGCode] = useState("");
  const [gLoc, setGLoc] = useState("");

  // Transfer
  const [fromId, setFromId] = useState(initialGodowns[0]?.id ?? "");
  const [toId, setToId] = useState(initialGodowns[1]?.id ?? "");
  const [itemId, setItemId] = useState(items[0]?.id ?? "");
  const [qty, setQty] = useState("10");

  const [error, setError] = useAutoDismissState(null, 4500);
  const [saving, setSaving] = useState(false);

  const reload = async () => {
    const res = await fetch(`/api/workspaces/${workspaceId}/godowns`);
    if (res.ok) {
      const data = await res.json();
      setGodowns(data.godowns ?? []);
      setTransfers(data.transfers ?? []);
    }
  };

  const handleCreateGodown = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const res = await fetch(`/api/workspaces/${workspaceId}/godowns`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "CREATE_GODOWN",
          name: gName,
          code: gCode,
          location: gLoc,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Unable to create godown.");
        return;
      }
      await reload();
      setGName("");
      setGCode("");
      setGLoc("");
    } finally {
      setSaving(false);
    }
  };

  const handleTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const res = await fetch(`/api/workspaces/${workspaceId}/godowns`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "CREATE_TRANSFER",
          fromGodownId: fromId,
          toGodownId: toId,
          inventoryItemId: itemId,
          quantity: Number(qty || 0),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Unable to log transfer.");
        return;
      }
      await reload();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-[var(--text-primary)]">
          Godowns &amp; Transfers
        </h1>
        <p className="text-xs text-[var(--text-muted)]">
          Manage warehouses, sales vans, and inter-godown stock transfers.
        </p>
      </div>

      {error ? (
        <div className="rounded-[8px] border border-[var(--semantic-negative)] bg-[var(--semantic-negative-soft)] px-3 py-2 text-xs text-[var(--semantic-negative)]">
          {error}
        </div>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Add Godown / Van</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreateGodown} className="grid gap-3 sm:grid-cols-3">
              <Input
                label="Name"
                placeholder="Main Godown"
                value={gName}
                onChange={(e) => setGName(e.target.value)}
                required
              />
              <Input
                label="Code"
                placeholder="GDN-01"
                value={gCode}
                onChange={(e) => setGCode(e.target.value)}
                required
              />
              <Input
                label="Location"
                placeholder="Akbari Mandi"
                value={gLoc}
                onChange={(e) => setGLoc(e.target.value)}
              />
              <div className="sm:col-span-3 flex justify-end">
                <Button type="submit" disabled={saving}>
                  Add Godown
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Log Stock Transfer</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleTransfer} className="grid gap-3 sm:grid-cols-2">
              <Select
                label="From Godown"
                value={fromId}
                onChange={(e) => setFromId(e.target.value)}
              >
                <option value="">Select...</option>
                {godowns.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name} ({g.code})
                  </option>
                ))}
              </Select>
              <Select
                label="To Godown / Van"
                value={toId}
                onChange={(e) => setToId(e.target.value)}
              >
                <option value="">Select...</option>
                {godowns.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name} ({g.code})
                  </option>
                ))}
              </Select>
              <Select
                label="Item"
                value={itemId}
                onChange={(e) => setItemId(e.target.value)}
              >
                <option value="">Select Item...</option>
                {items.map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.name}
                  </option>
                ))}
              </Select>
              <Input
                label="Quantity"
                type="number"
                min="1"
                value={qty}
                onChange={(e) => setQty(e.target.value)}
                required
              />
              <div className="sm:col-span-2 flex justify-end">
                <Button
                  type="submit"
                  disabled={saving || godowns.length < 2 || items.length === 0}
                >
                  Create Transfer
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
              <TableHead>Date</TableHead>
              <TableHead>From</TableHead>
              <TableHead>To</TableHead>
              <TableHead>Item</TableHead>
              <TableHead numeric>Qty</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {transfers.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="text-center text-xs text-[var(--text-muted)]">
                  No stock transfers logged yet.
                </TableCell>
              </TableRow>
            ) : (
              transfers.map((t) => (
                <TableRow key={t.id}>
                  <TableCell className="text-xs text-[var(--text-muted)] tabular-nums">
                    {new Date(t.transferredAt).toLocaleDateString("en-PK")}
                  </TableCell>
                  <TableCell className="font-semibold">{t.fromGodownName}</TableCell>
                  <TableCell>{t.toGodownName}</TableCell>
                  <TableCell>{t.itemName}</TableCell>
                  <TableCell numeric>{t.quantity}</TableCell>
                  <TableCell>
                    <Badge tone={t.status === "RECEIVED" ? "positive" : "warning"}>
                      {t.status}
                    </Badge>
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
