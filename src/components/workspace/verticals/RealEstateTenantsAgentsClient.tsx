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

interface TenantBuyerDTO {
  id: string;
  name: string;
  partyType: string;
  phone: string | null;
  currentBalance: number;
}

interface CommissionDTO {
  id: string;
  agentName: string;
  agentPhone: string | null;
  dealValue: number;
  commissionRate: number;
  commissionAmount: number;
  paidAmount: number;
  status: string;
}

export function RealEstateTenantsAgentsClient({
  workspaceId,
  initialTenantsBuyers,
  initialCommissions,
}: {
  workspaceId: string;
  initialTenantsBuyers: TenantBuyerDTO[];
  initialCommissions: CommissionDTO[];
}) {
  const [tenantsBuyers] = useSyncedState<TenantBuyerDTO[]>(initialTenantsBuyers);
  const [commissions, setCommissions] = useSyncedState<CommissionDTO[]>(initialCommissions);

  const [agentName, setAgentName] = useState("");
  const [agentPhone, setAgentPhone] = useState("");
  const [dealValue, setDealValue] = useState("");
  const [commissionRate, setCommissionRate] = useState("2");
  const [saving, setSaving] = useState(false);

  const reload = async () => {
    const res = await fetch(`/api/workspaces/${workspaceId}/tenants-agents`);
    if (res.ok) {
      const data = await res.json();
      setCommissions(data.commissions ?? []);
    }
  };

  const handleCreateCommission = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch(`/api/workspaces/${workspaceId}/tenants-agents`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "CREATE_COMMISSION",
          agentName,
          agentPhone,
          dealValue: Number(dealValue || 0),
          commissionRate: Number(commissionRate || 0),
        }),
      });
      if (res.ok) {
        await reload();
        setAgentName("");
        setAgentPhone("");
        setDealValue("");
      }
    } finally {
      setSaving(false);
    }
  };

  const payCommission = async (c: CommissionDTO) => {
    const due = Math.max(0, c.commissionAmount - c.paidAmount);
    if (due <= 0) return;
    await fetch(`/api/workspaces/${workspaceId}/tenants-agents`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "PAY_COMMISSION",
        commissionId: c.id,
        amountPkr: due,
        account: "RAAST_BANK",
      }),
    });
    await reload();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-[var(--text-primary)]">
          Tenants &amp; Agents
        </h1>
        <p className="text-xs text-[var(--text-muted)]">
          Directory of tenants &amp; buyers alongside broker commission tracking and payouts.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Record Broker / Agent Commission</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleCreateCommission} className="grid gap-3 sm:grid-cols-12">
            <div className="sm:col-span-3">
              <Input
                label="Agent / Broker Name"
                value={agentName}
                onChange={(e) => setAgentName(e.target.value)}
                required
              />
            </div>
            <div className="sm:col-span-3">
              <Input
                label="Phone"
                value={agentPhone}
                onChange={(e) => setAgentPhone(e.target.value)}
              />
            </div>
            <div className="sm:col-span-3">
              <Input
                label="Deal Value (Rs.)"
                type="number"
                value={dealValue}
                onChange={(e) => setDealValue(e.target.value)}
                required
              />
            </div>
            <div className="sm:col-span-2">
              <Input
                label="Rate (%)"
                type="number"
                step="0.1"
                value={commissionRate}
                onChange={(e) => setCommissionRate(e.target.value)}
                required
              />
            </div>
            <div className="flex items-end sm:col-span-1">
              <Button type="submit" fullWidth disabled={saving}>
                Add
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <div className="space-y-2">
        <h2 className="text-sm font-semibold">Agent Commissions</h2>
        <TableContainer>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Agent</TableHead>
                <TableHead numeric>Deal Value</TableHead>
                <TableHead numeric>Rate</TableHead>
                <TableHead numeric>Commission</TableHead>
                <TableHead numeric>Paid</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {commissions.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center text-xs text-[var(--text-muted)]">
                    No agent commissions recorded yet.
                  </TableCell>
                </TableRow>
              ) : (
                commissions.map((c) => (
                  <TableRow key={c.id}>
                    <TableCell className="font-semibold">{c.agentName}</TableCell>
                    <TableCell numeric>{formatPkr(c.dealValue)}</TableCell>
                    <TableCell numeric>{c.commissionRate}%</TableCell>
                    <TableCell numeric>{formatPkr(c.commissionAmount)}</TableCell>
                    <TableCell numeric>{formatPkr(c.paidAmount)}</TableCell>
                    <TableCell>
                      <Badge tone={c.status === "PAID" ? "positive" : "warning"}>
                        {c.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      {c.status !== "PAID" ? (
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => void payCommission(c)}
                        >
                          Pay Commission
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

      <div className="space-y-2">
        <h2 className="text-sm font-semibold">Tenants &amp; Buyers Directory</h2>
        <TableContainer>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Phone</TableHead>
                <TableHead numeric>Open Balance</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {tenantsBuyers.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={4} className="text-center text-xs text-[var(--text-muted)]">
                    Add tenants or buyers in Khata Ledger to see them here.
                  </TableCell>
                </TableRow>
              ) : (
                tenantsBuyers.map((tb) => (
                  <TableRow key={tb.id}>
                    <TableCell className="font-semibold">{tb.name}</TableCell>
                    <TableCell>
                      <Badge tone="default">{tb.partyType}</Badge>
                    </TableCell>
                    <TableCell className="text-xs text-[var(--text-muted)] tabular-nums">
                      {tb.phone ?? "—"}
                    </TableCell>
                    <TableCell numeric>{formatPkr(tb.currentBalance)}</TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </div>
    </div>
  );
}
