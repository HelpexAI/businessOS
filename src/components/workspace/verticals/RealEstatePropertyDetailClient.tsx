"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Pencil } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  StatCard,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui";
import {
  getOccupancyStatusMeta,
  RealEstatePropertyFormModal,
  type PropertyPartyOption,
  type PropertyUnitDTO,
} from "@/components/workspace/verticals/RealEstatePropertyFormModal";
import { formatPkr } from "@/lib/format";
import { useSyncedState } from "@/hooks/useSyncedState";

export interface PropertyDetailPayload {
  unit: PropertyUnitDTO & {
    tenantPhone: string | null;
    sellerPhone: string | null;
    createdAt: string;
    updatedAt: string;
  };
  rentBills: Array<{
    id: string;
    billingMonth: string;
    rentAmount: number;
    electricityAmount: number;
    gasAmount: number;
    waterMaintenance: number;
    totalAmount: number;
    paidAmount: number;
    status: string;
  }>;
  installments: Array<{
    id: string;
    scheduleNo: string;
    buyerName: string;
    totalPrice: number;
    paidAmount: number;
    installmentAmount: number;
    frequency: string;
    status: string;
  }>;
  commissions: Array<{
    id: string;
    agentName: string;
    dealValue: number;
    commissionRate: number;
    commissionAmount: number;
    paidAmount: number;
    status: string;
    dealDate: string;
  }>;
}

export function RealEstatePropertyDetailClient({
  workspaceId,
  initialDetail,
  parties,
}: {
  workspaceId: string;
  initialDetail: PropertyDetailPayload;
  parties: PropertyPartyOption[];
}) {
  const router = useRouter();
  const [detail] = useSyncedState<PropertyDetailPayload>(initialDetail);
  const [editOpen, setEditOpen] = useState(false);

  const { unit, rentBills, installments, commissions } = detail;
  const statusMeta = getOccupancyStatusMeta(unit.occupancyStatus);

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Link
            href={`/${workspaceId}/properties`}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Properties</span>
          </Link>
          <div className="mt-1 flex flex-wrap items-center gap-2.5">
            <h1 className="text-xl font-bold tracking-tight text-[var(--text-primary)]">
              {unit.projectName} — {unit.unitCode}
            </h1>
            <Badge tone={statusMeta.tone}>{statusMeta.label}</Badge>
            <Badge tone="default">{unit.unitType}</Badge>
          </div>
        </div>

        <Button onClick={() => setEditOpen(true)}>
          <Pencil className="h-3.5 w-3.5" strokeWidth={1.75} />
          <span>Edit Property</span>
        </Button>
      </div>

      {/* KPI Strip */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Monthly Rent"
          value={unit.monthlyRent !== null ? formatPkr(unit.monthlyRent) : "—"}
        />
        <StatCard
          label="Sale Price"
          value={unit.salePrice !== null ? formatPkr(unit.salePrice) : "—"}
        />
        <StatCard
          label="Security Deposit"
          value={unit.securityDeposit !== null ? formatPkr(unit.securityDeposit) : "—"}
        />
        <StatCard
          label="Live Due Balance"
          value={formatPkr(unit.dueBalance)}
          deltaTone={unit.dueBalance > 0 ? "warning" : "positive"}
          delta={unit.dueBalance > 0 ? "Pending" : "Clear"}
        />
      </div>

      {/* Property Overview Card */}
      <Card>
        <CardHeader>
          <CardTitle>Property Details</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 text-xs sm:grid-cols-2 lg:grid-cols-5">
          <div>
            <p className="text-[var(--text-muted)]">Project / Plaza</p>
            <p className="mt-1 font-semibold text-[var(--text-primary)]">{unit.projectName}</p>
          </div>
          <div>
            <p className="text-[var(--text-muted)]">Unit / Plot #</p>
            <p className="mt-1 font-semibold text-[var(--text-primary)]">{unit.unitCode}</p>
          </div>
          <div>
            <p className="text-[var(--text-muted)]">Area / Size</p>
            <p className="mt-1 font-semibold text-[var(--text-primary)]">
              {unit.areaSize ?? "—"}
            </p>
          </div>
          <div>
            <p className="text-[var(--text-muted)]">Buyer / Tenant</p>
            <p className="mt-1 font-semibold text-[var(--text-primary)]">
              {unit.tenantName ?? "Unassigned"}
            </p>
            {unit.tenantPhone ? (
              <p className="text-[11px] text-[var(--text-muted)] tabular-nums">
                {unit.tenantPhone}
              </p>
            ) : null}
          </div>
          <div>
            <p className="text-[var(--text-muted)]">Seller</p>
            <p className="mt-1 font-semibold text-[var(--text-primary)]">
              {unit.sellerName ?? "Unassigned"}
            </p>
            {unit.sellerPhone ? (
              <p className="text-[11px] text-[var(--text-muted)] tabular-nums">
                {unit.sellerPhone}
              </p>
            ) : null}
          </div>
        </CardContent>
      </Card>

      {/* Linked Rent & Meter Bills */}
      <div className="space-y-2">
        <h2 className="text-sm font-semibold text-[var(--text-primary)]">
          Rent &amp; Meter Bills ({rentBills.length})
        </h2>
        <TableContainer>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Month</TableHead>
                <TableHead numeric>Rent</TableHead>
                <TableHead numeric>Utilities</TableHead>
                <TableHead numeric>Total</TableHead>
                <TableHead numeric>Paid</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rentBills.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center text-xs text-[var(--text-muted)]">
                    No rent or utility meter bills recorded for this unit.
                  </TableCell>
                </TableRow>
              ) : (
                rentBills.map((b) => (
                  <TableRow key={b.id}>
                    <TableCell className="font-semibold tabular-nums">
                      {b.billingMonth}
                    </TableCell>
                    <TableCell numeric>{formatPkr(b.rentAmount)}</TableCell>
                    <TableCell numeric>
                      {formatPkr(
                        b.electricityAmount + b.gasAmount + b.waterMaintenance
                      )}
                    </TableCell>
                    <TableCell numeric className="font-semibold">
                      {formatPkr(b.totalAmount)}
                    </TableCell>
                    <TableCell numeric>{formatPkr(b.paidAmount)}</TableCell>
                    <TableCell>
                      <Badge
                        tone={
                          b.status === "PAID"
                            ? "positive"
                            : b.status === "PARTIAL"
                              ? "warning"
                              : "negative"
                        }
                      >
                        {b.status}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </div>

      {/* Linked Installment Schedules */}
      <div className="space-y-2">
        <h2 className="text-sm font-semibold text-[var(--text-primary)]">
          Installment Schedules ({installments.length})
        </h2>
        <TableContainer>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Schedule #</TableHead>
                <TableHead>Buyer</TableHead>
                <TableHead numeric>Total Price</TableHead>
                <TableHead numeric>Paid</TableHead>
                <TableHead numeric>Installment</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {installments.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center text-xs text-[var(--text-muted)]">
                    No installment schedules linked to this unit.
                  </TableCell>
                </TableRow>
              ) : (
                installments.map((s) => (
                  <TableRow key={s.id}>
                    <TableCell className="font-mono text-xs font-semibold">
                      {s.scheduleNo}
                    </TableCell>
                    <TableCell>{s.buyerName}</TableCell>
                    <TableCell numeric>{formatPkr(s.totalPrice)}</TableCell>
                    <TableCell numeric>{formatPkr(s.paidAmount)}</TableCell>
                    <TableCell numeric>
                      {formatPkr(s.installmentAmount)} / {s.frequency}
                    </TableCell>
                    <TableCell>
                      <Badge tone={s.status === "COMPLETED" ? "positive" : "accent"}>
                        {s.status}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </div>

      {/* Linked Agent Commissions */}
      {commissions.length > 0 ? (
        <div className="space-y-2">
          <h2 className="text-sm font-semibold text-[var(--text-primary)]">
            Agent Commissions ({commissions.length})
          </h2>
          <TableContainer>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Agent</TableHead>
                  <TableHead>Deal Date</TableHead>
                  <TableHead numeric>Deal Value</TableHead>
                  <TableHead numeric>Commission</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {commissions.map((c) => (
                  <TableRow key={c.id}>
                    <TableCell className="font-semibold">{c.agentName}</TableCell>
                    <TableCell className="text-xs text-[var(--text-muted)] tabular-nums">
                      {new Date(c.dealDate).toLocaleDateString("en-PK")}
                    </TableCell>
                    <TableCell numeric>{formatPkr(c.dealValue)}</TableCell>
                    <TableCell numeric>
                      {formatPkr(c.commissionAmount)} ({c.commissionRate}%)
                    </TableCell>
                    <TableCell>
                      <Badge tone={c.status === "PAID" ? "positive" : "warning"}>
                        {c.status}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </div>
      ) : null}

      {editOpen ? (
        <RealEstatePropertyFormModal
          workspaceId={workspaceId}
          editingProperty={unit}
          parties={parties}
          onClose={() => setEditOpen(false)}
          onSaved={() => {
            router.refresh();
          }}
        />
      ) : null}
    </div>
  );
}
