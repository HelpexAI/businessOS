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

interface PlanDTO {
  id: string;
  planNo: string;
  customerName: string;
  customerCnic: string | null;
  totalPayable: number;
  paidAmount: number;
  remainingBalance: number;
  monthlyInstallment: number;
  tenureMonths: number;
  nextDueDate: string | null;
  status: string;
}

export function ElectronicsInstallmentsClient({
  workspaceId,
  initialPlans,
  customers,
}: {
  workspaceId: string;
  initialPlans: PlanDTO[];
  customers: Array<{ id: string; name: string }>;
}) {
  const [plans, setPlans] = useSyncedState<PlanDTO[]>(initialPlans);
  const [partyId, setPartyId] = useState(customers[0]?.id ?? "");
  const [customerCnic, setCustomerCnic] = useState("");
  const [principalAmount, setPrincipalAmount] = useState("");
  const [downPayment, setDownPayment] = useState("0");
  const [markupAmount, setMarkupAmount] = useState("0");
  const [tenureMonths, setTenureMonths] = useState("6");
  const [saving, setSaving] = useState(false);

  const reload = async () => {
    const res = await fetch(`/api/workspaces/${workspaceId}/installments`);
    if (res.ok) {
      const data = await res.json();
      setPlans(data.plans ?? []);
    }
  };

  const handleCreatePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!partyId) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/workspaces/${workspaceId}/installments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "CREATE_PLAN",
          partyId,
          customerCnic,
          principalAmount: Number(principalAmount || 0),
          downPayment: Number(downPayment || 0),
          markupAmount: Number(markupAmount || 0),
          tenureMonths: Number(tenureMonths || 6),
        }),
      });
      if (res.ok) {
        await reload();
        setCustomerCnic("");
        setPrincipalAmount("");
      }
    } finally {
      setSaving(false);
    }
  };

  const recordEmi = async (plan: PlanDTO) => {
    const amount = Math.min(plan.monthlyInstallment, plan.remainingBalance);
    if (amount <= 0) return;
    await fetch(`/api/workspaces/${workspaceId}/installments`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "RECORD_PAYMENT",
        planId: plan.id,
        amountPkr: amount,
        account: "CASH",
      }),
    });
    await reload();
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-[var(--text-primary)]">
          Installment (EMI) Plans
        </h1>
        <p className="text-xs text-[var(--text-muted)]">
          Manage device installment schedules, customer CNIC verification, and monthly EMI collections.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Create EMI Plan</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleCreatePlan} className="grid gap-3 sm:grid-cols-12">
            <div className="sm:col-span-3">
              <Select
                label="Customer"
                value={partyId}
                onChange={(e) => setPartyId(e.target.value)}
              >
                <option value="">Select Customer...</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
            </div>
            <div className="sm:col-span-2">
              <Input
                label="Customer CNIC"
                placeholder="35202-1234567-1"
                value={customerCnic}
                onChange={(e) => setCustomerCnic(e.target.value)}
                required
              />
            </div>
            <div className="sm:col-span-2">
              <Input
                label="Device Price"
                type="number"
                min="1"
                value={principalAmount}
                onChange={(e) => setPrincipalAmount(e.target.value)}
                required
              />
            </div>
            <div className="sm:col-span-2">
              <Input
                label="Down Payment"
                type="number"
                min="0"
                value={downPayment}
                onChange={(e) => setDownPayment(e.target.value)}
              />
            </div>
            <div className="sm:col-span-1">
              <Input
                label="Markup"
                type="number"
                min="0"
                value={markupAmount}
                onChange={(e) => setMarkupAmount(e.target.value)}
              />
            </div>
            <div className="sm:col-span-1">
              <Input
                label="Months"
                type="number"
                min="1"
                value={tenureMonths}
                onChange={(e) => setTenureMonths(e.target.value)}
              />
            </div>
            <div className="flex items-end sm:col-span-1">
              <Button type="submit" fullWidth disabled={saving || customers.length === 0}>
                Create
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <TableContainer>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Plan #</TableHead>
              <TableHead>Customer</TableHead>
              <TableHead>CNIC</TableHead>
              <TableHead numeric>Monthly EMI</TableHead>
              <TableHead numeric>Remaining</TableHead>
              <TableHead>Next Due</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Action</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {plans.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8} className="text-center text-xs text-[var(--text-muted)]">
                  No installment plans created yet.
                </TableCell>
              </TableRow>
            ) : (
              plans.map((p) => (
                <TableRow key={p.id}>
                  <TableCell className="font-semibold tabular-nums">{p.planNo}</TableCell>
                  <TableCell>{p.customerName}</TableCell>
                  <TableCell className="font-mono text-xs tabular-nums">
                    {p.customerCnic ?? "—"}
                  </TableCell>
                  <TableCell numeric>{formatPkr(p.monthlyInstallment)}</TableCell>
                  <TableCell numeric>{formatPkr(p.remainingBalance)}</TableCell>
                  <TableCell className="text-xs text-[var(--text-muted)] tabular-nums">
                    {p.nextDueDate
                      ? new Date(p.nextDueDate).toLocaleDateString("en-PK")
                      : "Completed"}
                  </TableCell>
                  <TableCell>
                    <Badge tone={p.status === "COMPLETED" ? "positive" : "accent"}>
                      {p.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    {p.remainingBalance > 0 ? (
                      <Button size="sm" variant="secondary" onClick={() => void recordEmi(p)}>
                        Collect EMI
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
