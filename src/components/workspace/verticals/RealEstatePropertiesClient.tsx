"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, Pencil, Plus, Search } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  Select,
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

export function RealEstatePropertiesClient({
  workspaceId,
  initialUnits,
  parties,
}: {
  workspaceId: string;
  initialUnits: PropertyUnitDTO[];
  parties: PropertyPartyOption[];
}) {
  const router = useRouter();
  const [units, setUnits] = useSyncedState<PropertyUnitDTO[]>(initialUnits);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");

  const [modalOpen, setModalOpen] = useState(false);
  const [editingProperty, setEditingProperty] = useState<PropertyUnitDTO | null>(null);

  const filteredUnits = useMemo(() => {
    const q = search.trim().toLowerCase();
    return units.filter((u) => {
      if (statusFilter !== "ALL" && u.occupancyStatus !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        u.projectName.toLowerCase().includes(q) ||
        u.unitCode.toLowerCase().includes(q) ||
        u.unitType.toLowerCase().includes(q) ||
        (u.tenantName?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [units, search, statusFilter]);

  const reload = async () => {
    const res = await fetch(`/api/workspaces/${workspaceId}/properties`);
    if (res.ok) {
      const data = await res.json();
      setUnits(data.units ?? []);
    }
    router.refresh();
  };

  const openAddModal = () => {
    setEditingProperty(null);
    setModalOpen(true);
  };

  const openEditModal = (unit: PropertyUnitDTO) => {
    setEditingProperty(unit);
    setModalOpen(true);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[var(--text-primary)]">
            Properties
          </h1>
          <p className="text-xs text-[var(--text-muted)]">
            Registry of plots, shops, apartments, occupancy status, and live due balances.
          </p>
        </div>

        <Button onClick={openAddModal}>
          <Plus className="h-4 w-4" strokeWidth={2} />
          <span>Add Property</span>
        </Button>
      </div>

      {/* Filter Bar */}
      <Card>
        <CardContent className="grid gap-3 p-4 sm:grid-cols-2">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[var(--text-muted)]"
              strokeWidth={1.75}
            />
            <input
              type="text"
              placeholder="Search project, unit #, type, or tenant..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-9 w-full rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-card)] pl-9 pr-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none"
            />
          </div>
          <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="ALL">All Statuses</option>
            <option value="VACANT">Available</option>
            <option value="RENTED">Rented</option>
            <option value="SOLD_INSTALLMENT">Installment</option>
            <option value="SOLD_FULL">Sold</option>
            <option value="MAINTENANCE">Maintenance</option>
          </Select>
        </CardContent>
      </Card>

      <TableContainer>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Project / Unit</TableHead>
              <TableHead>Type</TableHead>
              <TableHead>Area</TableHead>
              <TableHead>Buyer / Tenant</TableHead>
              <TableHead>Seller</TableHead>
              <TableHead>Status</TableHead>
              <TableHead numeric>Rent / Price</TableHead>
              <TableHead numeric>Due Balance</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredUnits.length === 0 ? (
              <TableRow>
                <TableCell colSpan={9} className="text-center text-xs text-[var(--text-muted)]">
                  No property units found.
                </TableCell>
              </TableRow>
            ) : (
              filteredUnits.map((u) => {
                const statusMeta = getOccupancyStatusMeta(u.occupancyStatus);
                return (
                  <TableRow key={u.id}>
                    <TableCell className="font-semibold">
                      <Link
                        href={`/${workspaceId}/properties/${u.id}`}
                        className="text-[var(--text-primary)] underline decoration-[var(--border-default)] underline-offset-2 hover:text-[var(--accent-primary)] hover:decoration-[var(--accent-primary)]"
                      >
                        {u.projectName} — {u.unitCode}
                      </Link>
                    </TableCell>
                    <TableCell>
                      <Badge tone="default">{u.unitType}</Badge>
                    </TableCell>
                    <TableCell className="text-xs text-[var(--text-muted)]">
                      {u.areaSize ?? "—"}
                    </TableCell>
                    <TableCell>{u.tenantName ?? "—"}</TableCell>
                    <TableCell>{u.sellerName ?? "—"}</TableCell>
                    <TableCell>
                      <Badge tone={statusMeta.tone}>{statusMeta.label}</Badge>
                    </TableCell>
                    <TableCell numeric>
                      {u.monthlyRent
                        ? `${formatPkr(u.monthlyRent)}/mo`
                        : u.salePrice
                          ? formatPkr(u.salePrice)
                          : "—"}
                    </TableCell>
                    <TableCell numeric>{formatPkr(u.dueBalance)}</TableCell>
                    <TableCell className="text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <Link
                          href={`/${workspaceId}/properties/${u.id}`}
                          className="inline-flex h-8 items-center gap-1 rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-card)] px-2.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          <span>View</span>
                        </Link>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => openEditModal(u)}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          <span>Edit</span>
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </TableContainer>

      {modalOpen ? (
        <RealEstatePropertyFormModal
          workspaceId={workspaceId}
          editingProperty={editingProperty}
          parties={parties}
          onClose={() => {
            setModalOpen(false);
            setEditingProperty(null);
          }}
          onSaved={reload}
        />
      ) : null}
    </div>
  );
}
