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

interface RepairTicketDTO {
  id: string;
  ticketNo: string;
  customerName: string;
  deviceName: string;
  imeiOrSerial: string | null;
  faultSummary: string;
  isWarranty: boolean;
  estimatedCost: number;
  status: string;
}

export function ElectronicsRepairsClient({
  workspaceId,
  initialTickets,
}: {
  workspaceId: string;
  initialTickets: RepairTicketDTO[];
}) {
  const [tickets, setTickets] = useSyncedState<RepairTicketDTO[]>(initialTickets);
  const [customerName, setCustomerName] = useState("");
  const [deviceName, setDeviceName] = useState("");
  const [imeiOrSerial, setImeiOrSerial] = useState("");
  const [faultSummary, setFaultSummary] = useState("");
  const [isWarranty, setIsWarranty] = useState(false);
  const [estimatedCost, setEstimatedCost] = useState("0");
  const [saving, setSaving] = useState(false);

  const reload = async () => {
    const res = await fetch(`/api/workspaces/${workspaceId}/repairs`);
    if (res.ok) {
      const data = await res.json();
      setTickets(data.tickets ?? []);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch(`/api/workspaces/${workspaceId}/repairs`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerName,
          deviceName,
          imeiOrSerial,
          faultSummary,
          isWarranty,
          estimatedCost: Number(estimatedCost || 0),
        }),
      });
      if (res.ok) {
        await reload();
        setCustomerName("");
        setDeviceName("");
        setImeiOrSerial("");
        setFaultSummary("");
        setEstimatedCost("0");
      }
    } finally {
      setSaving(false);
    }
  };

  const updateStatus = async (id: string, status: string) => {
    await fetch(`/api/workspaces/${workspaceId}/repairs`, {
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
          Repairs &amp; Warranty
        </h1>
        <p className="text-xs text-[var(--text-muted)]">
          Log workshop job tickets, IMEI/serial links, warranty claims vs. paid repair charges.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>New Repair Job Ticket</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleCreate} className="grid gap-3 sm:grid-cols-12">
            <div className="sm:col-span-3">
              <Input
                label="Customer Name"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                required
              />
            </div>
            <div className="sm:col-span-3">
              <Input
                label="Device"
                placeholder="iPhone 14 Pro"
                value={deviceName}
                onChange={(e) => setDeviceName(e.target.value)}
                required
              />
            </div>
            <div className="sm:col-span-2">
              <Input
                label="IMEI / Serial"
                value={imeiOrSerial}
                onChange={(e) => setImeiOrSerial(e.target.value)}
              />
            </div>
            <div className="sm:col-span-2">
              <Input
                label="Fault"
                placeholder="Screen / Battery"
                value={faultSummary}
                onChange={(e) => setFaultSummary(e.target.value)}
                required
              />
            </div>
            <div className="sm:col-span-2">
              <Input
                label="Estimate (Rs.)"
                type="number"
                min="0"
                disabled={isWarranty}
                value={isWarranty ? "0" : estimatedCost}
                onChange={(e) => setEstimatedCost(e.target.value)}
              />
            </div>
            <div className="sm:col-span-9 flex items-center">
              <label className="flex items-center gap-2 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={isWarranty}
                  onChange={(e) => setIsWarranty(e.target.checked)}
                  className="h-4 w-4 accent-[var(--accent-primary)]"
                />
                <span>Covered under Warranty (Rs. 0 charge)</span>
              </label>
            </div>
            <div className="sm:col-span-3 flex justify-end">
              <Button type="submit" fullWidth disabled={saving}>
                Create Ticket
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <TableContainer>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Ticket #</TableHead>
              <TableHead>Customer</TableHead>
              <TableHead>Device / IMEI</TableHead>
              <TableHead>Fault</TableHead>
              <TableHead>Type</TableHead>
              <TableHead numeric>Charge</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Update</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {tickets.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8} className="text-center text-xs text-[var(--text-muted)]">
                  No repair tickets logged yet.
                </TableCell>
              </TableRow>
            ) : (
              tickets.map((t) => (
                <TableRow key={t.id}>
                  <TableCell className="font-semibold tabular-nums">{t.ticketNo}</TableCell>
                  <TableCell>{t.customerName}</TableCell>
                  <TableCell>
                    {t.deviceName}
                    {t.imeiOrSerial ? (
                      <span className="ml-1.5 font-mono text-xs text-[var(--text-muted)]">
                        ({t.imeiOrSerial})
                      </span>
                    ) : null}
                  </TableCell>
                  <TableCell className="text-xs text-[var(--text-muted)]">
                    {t.faultSummary}
                  </TableCell>
                  <TableCell>
                    <Badge tone={t.isWarranty ? "positive" : "default"}>
                      {t.isWarranty ? "Warranty" : "Paid"}
                    </Badge>
                  </TableCell>
                  <TableCell numeric>
                    {t.isWarranty ? "Warranty" : formatPkr(t.estimatedCost)}
                  </TableCell>
                  <TableCell>
                    <Badge tone={t.status === "DELIVERED" ? "positive" : "warning"}>
                      {t.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <select
                      value={t.status}
                      onChange={(e) => void updateStatus(t.id, e.target.value)}
                      className="h-7 rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-card)] px-2 text-xs"
                    >
                      <option value="RECEIVED">Received</option>
                      <option value="DIAGNOSING">Diagnosing</option>
                      <option value="AWAITING_PARTS">Awaiting Parts</option>
                      <option value="REPAIRED">Repaired</option>
                      <option value="DELIVERED">Delivered</option>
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
