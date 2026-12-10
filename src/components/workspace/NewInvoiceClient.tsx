"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Plus, Trash2 } from "lucide-react";
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Input,
  Select,
} from "@/components/ui";
import { formatPkr } from "@/lib/format";
import { useSyncedState } from "@/hooks/useSyncedState";
import { useAutoDismissState } from "@/hooks/useAutoDismissState";
import type { BusinessType } from "@/generated/prisma/enums";

interface PartyOption {
  id: string;
  name: string;
  phone: string | null;
}

interface InventoryOption {
  id: string;
  name: string;
  salePrice: number;
  stockQty: number;
  unit: string;
}

export interface PropertyInvoiceOption {
  id: string;
  label: string;
  projectName: string;
  unitCode: string;
  unitType: string;
  monthlyRent: number | null;
  salePrice: number | null;
  tenantPartyId: string | null;
}

interface LineDraft {
  inventoryItemId: string;
  propertyUnitId: string;
  description: string;
  quantity: number;
  unitPrice: number;
}

type InvoiceTypeOption =
  | "CREDIT"
  | "WHOLESALE"
  | "RENT"
  | "INSTALLMENT"
  | "RETAIL"
  | "SALE";

export function NewInvoiceClient({
  workspaceId,
  businessType = "KIRYANA",
  initialParties,
  inventoryItems,
  propertyUnits = [],
}: {
  workspaceId: string;
  businessType?: BusinessType;
  initialParties: PartyOption[];
  inventoryItems: InventoryOption[];
  propertyUnits?: PropertyInvoiceOption[];
}) {
  const isRealEstate = businessType === "REAL_ESTATE";
  const router = useRouter();
  const [parties, setParties] = useSyncedState<PartyOption[]>(initialParties);
  const [partyId, setPartyId] = useState(initialParties[0]?.id ?? "");
  const [invoiceType, setInvoiceType] = useState<InvoiceTypeOption>(
    isRealEstate ? "RENT" : "CREDIT"
  );
  const [dueDate, setDueDate] = useState("");
  const [discountStr, setDiscountStr] = useState("0");
  const [paidNowStr, setPaidNowStr] = useState("0");
  const [account, setAccount] = useState<"CASH" | "RAAST_BANK" | "EASYPAISA_JAZZCASH">(
    "CASH"
  );
  const [notes, setNotes] = useState("");
  const [lines, setLines] = useState<LineDraft[]>([
    {
      inventoryItemId: "",
      propertyUnitId: "",
      description: "",
      quantity: 1,
      unitPrice: 0,
    },
  ]);

  const [newPartyName, setNewPartyName] = useState("");
  const [showAddParty, setShowAddParty] = useState(false);

  const [error, setError] = useAutoDismissState(null, 4500);
  const [submitting, setSubmitting] = useState(false);

  const subtotal = useMemo(
    () => lines.reduce((sum, l) => sum + l.quantity * l.unitPrice, 0),
    [lines]
  );
  const discountPkr = Math.max(0, Math.min(Number(discountStr || 0), subtotal));
  const grandTotal = Math.max(0, subtotal - discountPkr);
  const paidNowPkr = Math.max(0, Math.min(Number(paidNowStr || 0), grandTotal));
  const balanceDue = Math.max(0, grandTotal - paidNowPkr);

  const updateLine = (index: number, patch: Partial<LineDraft>) => {
    setLines((prev) =>
      prev.map((line, i) => (i === index ? { ...line, ...patch } : line))
    );
  };

  const handleInventoryPick = (index: number, itemId: string) => {
    const found = inventoryItems.find((i) => i.id === itemId);
    if (!found || found.stockQty <= 0) {
      updateLine(index, { inventoryItemId: "" });
      return;
    }
    updateLine(index, {
      inventoryItemId: found.id,
      propertyUnitId: "",
      description: found.name,
      unitPrice: found.salePrice,
    });
  };

  const buildPropertyLineDescription = (
    prop: PropertyInvoiceOption,
    invType: InvoiceTypeOption
  ) => {
    const prefix =
      invType === "RENT"
        ? "Monthly Rent"
        : invType === "INSTALLMENT"
          ? "Property Installment"
          : "Property Sale";
    return `${prefix} — ${prop.projectName} (${prop.unitCode})`;
  };

  const resolvePropertyDefaultRate = (
    prop: PropertyInvoiceOption,
    invType: InvoiceTypeOption
  ) => {
    if (invType === "RENT") return prop.monthlyRent ?? 0;
    return prop.salePrice ?? prop.monthlyRent ?? 0;
  };

  const handlePropertyPick = (index: number, propertyId: string) => {
    const found = propertyUnits.find((p) => p.id === propertyId);
    if (!found) {
      updateLine(index, { propertyUnitId: "" });
      return;
    }
    updateLine(index, {
      inventoryItemId: "",
      propertyUnitId: found.id,
      description: buildPropertyLineDescription(found, invoiceType),
      unitPrice: resolvePropertyDefaultRate(found, invoiceType),
    });
    if (!partyId && found.tenantPartyId) {
      setPartyId(found.tenantPartyId);
    }
  };

  const handleInvoiceTypeChange = (nextType: InvoiceTypeOption) => {
    setInvoiceType(nextType);
    if (isRealEstate) {
      setLines((prev) =>
        prev.map((line) => {
          if (!line.propertyUnitId) return line;
          const prop = propertyUnits.find((p) => p.id === line.propertyUnitId);
          if (!prop) return line;
          return {
            ...line,
            description: buildPropertyLineDescription(prop, nextType),
            unitPrice: resolvePropertyDefaultRate(prop, nextType),
          };
        })
      );
    }
  };

  const handleAddParty = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPartyName.trim()) return;
    const res = await fetch(`/api/workspaces/${workspaceId}/parties`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: newPartyName.trim(),
        partyType: isRealEstate ? "BUYER" : "CUSTOMER",
      }),
    });
    const data = await res.json();
    if (res.ok && data.party) {
      setParties((prev) => [...prev, data.party]);
      setPartyId(data.party.id);
      setNewPartyName("");
      setShowAddParty(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!partyId) {
      setError("Please select or add a client / party.");
      return;
    }

    const validLines = lines.filter((l) => l.description.trim() && l.quantity > 0);
    if (validLines.length === 0) {
      setError("Add at least one valid line item.");
      return;
    }

    for (const line of validLines) {
      if (line.inventoryItemId) {
        const inv = inventoryItems.find((i) => i.id === line.inventoryItemId);
        if (inv && (inv.stockQty <= 0 || line.quantity > inv.stockQty)) {
          setError(
            inv.stockQty <= 0
              ? `"${inv.name}" is out of stock and cannot be added.`
              : `Only ${inv.stockQty} ${inv.unit} in stock for "${inv.name}".`
          );
          return;
        }
      }
    }

    setSubmitting(true);
    try {
      const res = await fetch(`/api/workspaces/${workspaceId}/invoices`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          partyId,
          invoiceType,
          dueDate: dueDate || null,
          discountPkr,
          paidNowPkr,
          account,
          notes,
          items: validLines.map((l) => ({
            inventoryItemId: l.inventoryItemId || null,
            propertyUnitId: l.propertyUnitId || null,
            description: l.description.trim(),
            quantity: l.quantity,
            unitPrice: l.unitPrice,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Unable to create invoice.");
        return;
      }
      router.push(`/${workspaceId}/invoices`);
      router.refresh();
    } catch {
      setError("Network error while creating invoice.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <Link
            href={`/${workspaceId}/invoices`}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Invoices</span>
          </Link>
          <h1 className="mt-1 text-xl font-bold tracking-tight text-[var(--text-primary)]">
            {isRealEstate ? "Create Property Invoice" : "Create New Invoice"}
          </h1>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>
              {isRealEstate ? "Property & Billing Line Items" : "Invoice Line Items"}
            </CardTitle>
            <Button
              size="sm"
              variant="secondary"
              onClick={() =>
                setLines((prev) => [
                  ...prev,
                  {
                    inventoryItemId: "",
                    propertyUnitId: "",
                    description: "",
                    quantity: 1,
                    unitPrice: 0,
                  },
                ])
              }
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add Line</span>
            </Button>
          </CardHeader>
          <CardContent className="space-y-3">
            {error ? (
              <div className="rounded-[8px] border border-[var(--semantic-negative)] bg-[var(--semantic-negative-soft)] px-3 py-2 text-xs text-[var(--semantic-negative)]">
                {error}
              </div>
            ) : null}

            {lines.map((line, idx) => (
              <div
                key={idx}
                className="grid gap-2.5 rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-subtle)] p-3 sm:grid-cols-12"
              >
                <div className="sm:col-span-4">
                  {isRealEstate ? (
                    <Select
                      label={idx === 0 ? "Property (Optional)" : undefined}
                      value={line.propertyUnitId}
                      onChange={(e) => handlePropertyPick(idx, e.target.value)}
                    >
                      <option value="">Custom Charge / Fee</option>
                      {propertyUnits.map((prop) => (
                        <option key={prop.id} value={prop.id}>
                          {prop.label}
                        </option>
                      ))}
                    </Select>
                  ) : (
                    <Select
                      label={idx === 0 ? "Catalog Item (Optional)" : undefined}
                      value={line.inventoryItemId}
                      onChange={(e) => handleInventoryPick(idx, e.target.value)}
                    >
                      <option value="">Custom Line</option>
                      {inventoryItems.map((item) => {
                        const outOfStock = item.stockQty <= 0;
                        return (
                          <option key={item.id} value={item.id} disabled={outOfStock}>
                            {item.name} —{" "}
                            {outOfStock
                              ? "Out of stock"
                              : `${item.stockQty} ${item.unit}`}
                          </option>
                        );
                      })}
                    </Select>
                  )}
                </div>

                <div className="sm:col-span-4">
                  <Input
                    label={idx === 0 ? "Description" : undefined}
                    placeholder={
                      isRealEstate
                        ? "Rent, installment, or property sale charge"
                        : "Item or service description"
                    }
                    value={line.description}
                    onChange={(e) => updateLine(idx, { description: e.target.value })}
                    required
                  />
                </div>

                <div className="sm:col-span-2">
                  <Input
                    label={idx === 0 ? "Qty" : undefined}
                    type="number"
                    min="0.001"
                    step="0.001"
                    value={line.quantity}
                    onChange={(e) =>
                      updateLine(idx, { quantity: Number(e.target.value || 0) })
                    }
                    required
                  />
                </div>

                <div className="flex items-end gap-1.5 sm:col-span-2">
                  <Input
                    label={idx === 0 ? "Rate" : undefined}
                    type="number"
                    min="0"
                    step="0.01"
                    value={line.unitPrice}
                    onChange={(e) =>
                      updateLine(idx, { unitPrice: Number(e.target.value || 0) })
                    }
                    required
                  />
                  {lines.length > 1 ? (
                    <button
                      type="button"
                      onClick={() =>
                        setLines((prev) => prev.filter((_, i) => i !== idx))
                      }
                      className="mb-2 text-[var(--text-muted)] hover:text-[var(--semantic-negative)] cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  ) : null}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card className="h-fit">
          <CardHeader>
            <CardTitle>
              {isRealEstate ? "Buyer / Tenant & Payment" : "Client & Payment"}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold">
                  {isRealEstate ? "Buyer / Tenant" : "Client / Party"}
                </span>
                <button
                  type="button"
                  onClick={() => setShowAddParty((p) => !p)}
                  className="text-xs font-semibold text-[var(--accent-primary)] hover:underline cursor-pointer"
                >
                  + Quick Add
                </button>
              </div>
              <Select value={partyId} onChange={(e) => setPartyId(e.target.value)}>
                <option value="">
                  {isRealEstate ? "Select Buyer / Tenant..." : "Select Client..."}
                </option>
                {parties.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </Select>

              {showAddParty ? (
                <div className="flex gap-2 rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-subtle)] p-2">
                  <Input
                    placeholder={
                      isRealEstate ? "Buyer / Tenant name" : "Client name"
                    }
                    value={newPartyName}
                    onChange={(e) => setNewPartyName(e.target.value)}
                  />
                  <Button size="sm" onClick={handleAddParty}>
                    Save
                  </Button>
                </div>
              ) : null}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Select
                label="Invoice Type"
                value={invoiceType}
                onChange={(e) =>
                  handleInvoiceTypeChange(e.target.value as InvoiceTypeOption)
                }
              >
                {isRealEstate ? (
                  <>
                    <option value="RENT">Rent</option>
                    <option value="INSTALLMENT">Installment</option>
                    <option value="SALE">Sale</option>
                  </>
                ) : (
                  <>
                    <option value="CREDIT">Credit</option>
                    <option value="WHOLESALE">Wholesale</option>
                    <option value="RENT">Rent</option>
                    <option value="INSTALLMENT">Installment</option>
                    <option value="RETAIL">Retail</option>
                  </>
                )}
              </Select>
              <Input
                label="Due Date"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Input
                label="Discount (Rs.)"
                type="number"
                min="0"
                value={discountStr}
                onChange={(e) => setDiscountStr(e.target.value)}
              />
              <Input
                label="Paid Now (Rs.)"
                type="number"
                min="0"
                value={paidNowStr}
                onChange={(e) => setPaidNowStr(e.target.value)}
              />
            </div>

            <Select
              label="Payment Account"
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

            <Input
              label="Notes (Optional)"
              placeholder="Delivery terms or reference..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />

            <div className="space-y-1.5 rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-subtle)] p-3 text-xs">
              <div className="flex justify-between">
                <span className="text-[var(--text-muted)]">Grand Total</span>
                <span className="font-bold tabular-nums">{formatPkr(grandTotal)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--text-muted)]">Paid Now</span>
                <span className="font-semibold text-[var(--semantic-positive)] tabular-nums">
                  {formatPkr(paidNowPkr)}
                </span>
              </div>
              <div className="flex justify-between border-t border-[var(--border-default)] pt-1.5 font-bold">
                <span>Balance Due</span>
                <span className="tabular-nums">{formatPkr(balanceDue)}</span>
              </div>
            </div>

            <Button type="submit" fullWidth disabled={submitting}>
              {submitting ? "Creating Invoice..." : "Issue Invoice"}
            </Button>
          </CardContent>
        </Card>
      </form>
    </div>
  );
}
