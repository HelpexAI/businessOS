"use client";

import React, { useState } from "react";
import { X } from "lucide-react";
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Input,
  Select,
} from "@/components/ui";
import { useAutoDismissState } from "@/hooks/useAutoDismissState";

export interface PropertyUnitDTO {
  id: string;
  projectName: string;
  unitCode: string;
  unitType: string;
  areaSize: string | null;
  monthlyRent: number | null;
  salePrice: number | null;
  securityDeposit: number | null;
  tenantPartyId: string | null;
  tenantName: string | null;
  sellerPartyId: string | null;
  sellerName: string | null;
  occupancyStatus: string;
  dueBalance: number;
}

export interface PropertyPartyOption {
  id: string;
  name: string;
  partyType?: string;
}

export function getOccupancyStatusMeta(status: string): {
  label: string;
  tone: "positive" | "warning" | "accent" | "default";
} {
  if (status === "RENTED") return { label: "Rented", tone: "positive" };
  if (status === "SOLD_INSTALLMENT") return { label: "Installment", tone: "accent" };
  if (status === "VACANT") return { label: "Available", tone: "warning" };
  if (status === "SOLD_FULL") return { label: "Sold", tone: "default" };
  if (status === "MAINTENANCE") return { label: "Maintenance", tone: "warning" };
  return { label: status, tone: "default" };
}

export function RealEstatePropertyFormModal({
  workspaceId,
  editingProperty,
  parties,
  onClose,
  onSaved,
}: {
  workspaceId: string;
  editingProperty: PropertyUnitDTO | null;
  parties: PropertyPartyOption[];
  onClose: () => void;
  onSaved: () => void | Promise<void>;
}) {
  const [projectName, setProjectName] = useState(editingProperty?.projectName ?? "");
  const [unitCode, setUnitCode] = useState(editingProperty?.unitCode ?? "");
  const [unitType, setUnitType] = useState(editingProperty?.unitType ?? "SHOP");
  const [areaSize, setAreaSize] = useState(editingProperty?.areaSize ?? "");
  const [monthlyRent, setMonthlyRent] = useState(
    editingProperty?.monthlyRent !== null && editingProperty?.monthlyRent !== undefined
      ? String(editingProperty.monthlyRent)
      : ""
  );
  const [salePrice, setSalePrice] = useState(
    editingProperty?.salePrice !== null && editingProperty?.salePrice !== undefined
      ? String(editingProperty.salePrice)
      : ""
  );
  const [securityDeposit, setSecurityDeposit] = useState(
    editingProperty?.securityDeposit !== null &&
      editingProperty?.securityDeposit !== undefined
      ? String(editingProperty.securityDeposit)
      : ""
  );
  const [tenantPartyId, setTenantPartyId] = useState(
    editingProperty?.tenantPartyId ?? ""
  );
  const [sellerPartyId, setSellerPartyId] = useState(
    editingProperty?.sellerPartyId ?? ""
  );
  const [occupancyStatus, setOccupancyStatus] = useState(
    editingProperty?.occupancyStatus ?? "VACANT"
  );
  const [error, setError] = useAutoDismissState(null, 4500);
  const [saving, setSaving] = useState(false);

  const buyerTenantParties = parties.filter(
    (p) =>
      !p.partyType ||
      p.partyType === "BUYER" ||
      p.partyType === "TENANT" ||
      p.partyType === "BOTH"
  );
  const sellerParties = parties.filter(
    (p) =>
      !p.partyType ||
      p.partyType === "SELLER" ||
      p.partyType === "VENDOR" ||
      p.partyType === "BOTH"
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const endpoint = editingProperty
        ? `/api/workspaces/${workspaceId}/properties/${editingProperty.id}`
        : `/api/workspaces/${workspaceId}/properties`;
      const res = await fetch(endpoint, {
        method: editingProperty ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectName,
          unitCode,
          unitType,
          areaSize,
          monthlyRent: monthlyRent !== "" ? Number(monthlyRent) : null,
          salePrice: salePrice !== "" ? Number(salePrice) : null,
          securityDeposit: securityDeposit !== "" ? Number(securityDeposit) : null,
          tenantPartyId: tenantPartyId || null,
          sellerPartyId: sellerPartyId || null,
          occupancyStatus,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Unable to save property details.");
        return;
      }
      await onSaved();
      onClose();
    } catch {
      setError("Network error while saving property.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <Card className="max-h-[90vh] w-full max-w-xl overflow-y-auto">
        <CardHeader>
          <CardTitle>
            {editingProperty
              ? `Edit Property — ${editingProperty.projectName} (${editingProperty.unitCode})`
              : "Add New Property"}
          </CardTitle>
          <button
            type="button"
            onClick={onClose}
            className="rounded-[6px] border border-[var(--border-default)] p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <X className="h-4 w-4" strokeWidth={1.75} />
          </button>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            {error ? (
              <div className="rounded-[8px] border border-[var(--semantic-negative)] bg-[var(--semantic-negative-soft)] px-3 py-2 text-xs font-medium text-[var(--semantic-negative)]">
                {error}
              </div>
            ) : null}

            <div className="grid gap-3 sm:grid-cols-2">
              <Input
                label="Project / Plaza"
                placeholder="City Heights Plaza"
                value={projectName}
                onChange={(e) => setProjectName(e.target.value)}
                required
              />
              <Input
                label="Unit / Plot #"
                placeholder="Shop-14"
                value={unitCode}
                onChange={(e) => setUnitCode(e.target.value)}
                required
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <Select
                label="Property Type"
                value={unitType}
                onChange={(e) => setUnitType(e.target.value)}
              >
                <option value="SHOP">Shop</option>
                <option value="APARTMENT">Apartment</option>
                <option value="PLOT">Plot</option>
                <option value="HOUSE">House</option>
                <option value="OFFICE">Office</option>
                <option value="WAREHOUSE">Warehouse</option>
              </Select>

              <Input
                label="Size / Area"
                placeholder="5 Marla"
                value={areaSize}
                onChange={(e) => setAreaSize(e.target.value)}
              />

              <Select
                label="Occupancy Status"
                value={occupancyStatus}
                onChange={(e) => setOccupancyStatus(e.target.value)}
              >
                <option value="VACANT">Available</option>
                <option value="RENTED">Rented</option>
                <option value="SOLD_INSTALLMENT">Installment</option>
                <option value="SOLD_FULL">Sold</option>
                <option value="MAINTENANCE">Maintenance</option>
              </Select>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <Input
                label="Monthly Rent (Rs.)"
                type="number"
                min="0"
                step="0.01"
                value={monthlyRent}
                onChange={(e) => setMonthlyRent(e.target.value)}
              />
              <Input
                label="Sale Price (Rs.)"
                type="number"
                min="0"
                step="0.01"
                value={salePrice}
                onChange={(e) => setSalePrice(e.target.value)}
              />
              <Input
                label="Security Deposit (Rs.)"
                type="number"
                min="0"
                step="0.01"
                value={securityDeposit}
                onChange={(e) => setSecurityDeposit(e.target.value)}
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <Select
                label="Buyer / Tenant (Optional)"
                value={tenantPartyId}
                onChange={(e) => setTenantPartyId(e.target.value)}
              >
                <option value="">Unassigned</option>
                {buyerTenantParties.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </Select>

              <Select
                label="Seller Account (Optional)"
                value={sellerPartyId}
                onChange={(e) => setSellerPartyId(e.target.value)}
              >
                <option value="">Unassigned</option>
                {sellerParties.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </Select>
            </div>

            <div className="flex justify-end gap-2 border-t border-[var(--border-default)] pt-3">
              <Button variant="secondary" onClick={onClose}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving
                  ? "Saving..."
                  : editingProperty
                    ? "Update Property"
                    : "Save Property"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
