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

interface ScheduleDTO {
  id: string;
  scheduleNo: string;
  unitLabel: string;
  buyerName: string;
  totalPrice: number;
  paidAmount: number;
  balance: number;
  installmentAmount: number;
  frequency: string;
  nextDueDate: string | null;
  status: string;
}

export function RealEstateInstallmentsClient({
  workspaceId,
  initialSchedules,
  units,
  buyers,
}: {
  workspaceId: string;
  initialSchedules: ScheduleDTO[];
  units: Array<{ id: string; label: string }>;
  buyers: Array<{ id: string; name: string }>;
}) {
  const [schedules, setSchedules] = useSyncedState<ScheduleDTO[]>(initialSchedules);
  const [unitId, setUnitId] = useState(units[0]?.id ?? "");
  const [partyId, setPartyId] = useState(buyers[0]?.id ?? "");
  const [totalPrice, setTotalPrice] = useState("");
  const [downPay, setDownPay] = useState("0");
  const [instAmt, setInstAmt] = useState("");
  const [frequency, setFrequency] = useState("MONTHLY");
  const [saving, setSaving] = useState(false);

  const reload = async () => {
    const res = await fetch(`/api/workspaces/${workspaceId}/property-installments`);
    if (res.ok) {
      const data = await res.json();
      setSchedules(data.schedules ?? []);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!unitId || !partyId) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/workspaces/${workspaceId}/property-installments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "CREATE_SCHEDULE",
          propertyUnitId: unitId,
          partyId,
          totalPrice: Number(totalPrice || 0),
          bookingDownPay: Number(downPay || 0),
          installmentAmount: Number(instAmt || 0),
          frequency,
        }),
      });
      if (res.ok) {
        await reload();
        setTotalPrice("");
        setInstAmt("");
      }
    } finally {
      setSaving(false);
    }
  };

  const collectInstallment = async (s: ScheduleDTO) => {
    const amount = Math.min(s.installmentAmount, s.balance);
    if (amount <= 0) return;
    await fetch(`/api/workspaces/${workspaceId}/property-installments`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "RECORD_PAYMENT",
        scheduleId: s.id,
        amountPkr: amount,
        account: "RAAST_BANK",
      }),
    });
    await reload();
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-[var(--text-primary)]">
          Installments &amp; Files
        </h1>
        <p className="text-xs text-[var(--text-muted)]">
          Plot and unit installment schedules, buyer allocations, due dates, and remaining balances.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Create Plot / Unit File Schedule</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleCreate} className="grid gap-3 sm:grid-cols-12">
            <div className="sm:col-span-3">
              <Select
                label="Plot / Unit"
                value={unitId}
                onChange={(e) => setUnitId(e.target.value)}
              >
                <option value="">Select Unit...</option>
                {units.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.label}
                  </option>
                ))}
              </Select>
            </div>
            <div className="sm:col-span-3">
              <Select
                label="Buyer"
                value={partyId}
                onChange={(e) => setPartyId(e.target.value)}
              >
                <option value="">Select Buyer...</option>
                {buyers.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </Select>
            </div>
            <div className="sm:col-span-2">
              <Input
                label="Total Price (Rs.)"
                type="number"
                value={totalPrice}
                onChange={(e) => setTotalPrice(e.target.value)}
                required
              />
            </div>
            <div className="sm:col-span-1">
              <Input
                label="Booking"
                type="number"
                value={downPay}
                onChange={(e) => setDownPay(e.target.value)}
              />
            </div>
            <div className="sm:col-span-2">
              <Input
                label="Installment (Rs.)"
                type="number"
                value={instAmt}
                onChange={(e) => setInstAmt(e.target.value)}
                required
              />
            </div>
            <div className="sm:col-span-2">
              <Select
                label="Frequency"
                value={frequency}
                onChange={(e) => setFrequency(e.target.value)}
              >
                <option value="MONTHLY">Monthly</option>
                <option value="QUARTERLY">Quarterly</option>
              </Select>
            </div>
            <div className="flex items-end sm:col-span-12 sm:justify-end">
              <Button
                type="submit"
                disabled={saving || units.length === 0 || buyers.length === 0}
              >
                Add File
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <TableContainer>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>File #</TableHead>
              <TableHead>Plot / Unit</TableHead>
              <TableHead>Buyer</TableHead>
              <TableHead numeric>Installment</TableHead>
              <TableHead numeric>Balance</TableHead>
              <TableHead>Next Due</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Action</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {schedules.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8} className="text-center text-xs text-[var(--text-muted)]">
                  No installment files created yet.
                </TableCell>
              </TableRow>
            ) : (
              schedules.map((s) => (
                <TableRow key={s.id}>
                  <TableCell className="font-semibold tabular-nums">{s.scheduleNo}</TableCell>
                  <TableCell>{s.unitLabel}</TableCell>
                  <TableCell>{s.buyerName}</TableCell>
                  <TableCell numeric>
                    {formatPkr(s.installmentAmount)} ({s.frequency})
                  </TableCell>
                  <TableCell numeric>{formatPkr(s.balance)}</TableCell>
                  <TableCell className="text-xs text-[var(--text-muted)] tabular-nums">
                    {s.nextDueDate
                      ? new Date(s.nextDueDate).toLocaleDateString("en-PK")
                      : "Completed"}
                  </TableCell>
                  <TableCell>
                    <Badge tone={s.status === "COMPLETED" ? "positive" : "accent"}>
                      {s.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    {s.balance > 0 ? (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => void collectInstallment(s)}
                      >
                        Collect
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
