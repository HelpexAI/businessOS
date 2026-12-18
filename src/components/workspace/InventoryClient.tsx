"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, Layers, Pencil, Plus, Search, Trash2, X } from "lucide-react";
import { useSyncedState } from "@/hooks/useSyncedState";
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

export interface InventoryBatchDTO {
  id: string;
  batchNumber: string;
  formulaSalt: string | null;
  manufacturer: string | null;
  vendorName: string | null;
  receivedAt: string;
  expiryDate: string;
  quantityOnHand: number;
  purchaseRate: number;
  mrp: number;
}

export interface InventoryItemDTO {
  id: string;
  sku: string | null;
  barcode: string | null;
  name: string;
  category: string | null;
  unit: string;
  costPrice: number;
  salePrice: number;
  stockQty: number;
  reorderLevel: number;
}

export function InventoryClient({
  workspaceId,
  initialItems,
  batchesByItem = {},
}: {
  workspaceId: string;
  initialItems: InventoryItemDTO[];
  batchesByItem?: Record<string, InventoryBatchDTO[]>;
}) {
  const router = useRouter();
  const [nowMs] = useState(() => Date.now());
  const [items, setItems] = useSyncedState<InventoryItemDTO[]>(initialItems);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<InventoryItemDTO | null>(null);
  const [batchModalItem, setBatchModalItem] = useState<InventoryItemDTO | null>(
    null
  );

  // Add / Edit Item Form State
  const [sku, setSku] = useState("");
  const [barcode, setBarcode] = useState("");
  const [name, setName] = useState("");
  const [category, setCategory] = useState("");
  const [unit, setUnit] = useState("PCS");
  const [costPrice, setCostPrice] = useState("");
  const [salePrice, setSalePrice] = useState("");
  const [stockQty, setStockQty] = useState("");
  const [reorderLevel, setReorderLevel] = useState("5");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const categories = useMemo(() => {
    const set = new Set<string>();
    items.forEach((i) => {
      if (i.category) set.add(i.category);
    });
    return Array.from(set).sort();
  }, [items]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (categoryFilter !== "ALL" && item.category !== categoryFilter) {
        return false;
      }
      if (statusFilter === "OUT" && item.stockQty > 0) return false;
      if (
        statusFilter === "LOW" &&
        !(item.stockQty > 0 && item.stockQty <= item.reorderLevel)
      ) {
        return false;
      }
      if (statusFilter === "IN_STOCK" && item.stockQty <= item.reorderLevel) {
        return false;
      }
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        (item.sku?.toLowerCase().includes(q) ?? false) ||
        (item.barcode?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [items, search, categoryFilter, statusFilter]);

  const openAddDrawer = () => {
    setEditingItem(null);
    setSku("");
    setBarcode("");
    setName("");
    setCategory("");
    setUnit("PCS");
    setCostPrice("");
    setSalePrice("");
    setStockQty("");
    setReorderLevel("5");
    setError(null);
    setDrawerOpen(true);
  };

  const openEditDrawer = (item: InventoryItemDTO) => {
    setEditingItem(item);
    setSku(item.sku ?? "");
    setBarcode(item.barcode ?? "");
    setName(item.name);
    setCategory(item.category ?? "");
    setUnit(item.unit);
    setCostPrice(String(item.costPrice));
    setSalePrice(String(item.salePrice));
    setStockQty(String(item.stockQty));
    setReorderLevel(String(item.reorderLevel));
    setError(null);
    setDrawerOpen(true);
  };

  const handleSaveItem = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const endpoint = editingItem
        ? `/api/workspaces/${workspaceId}/inventory/${editingItem.id}`
        : `/api/workspaces/${workspaceId}/inventory`;
      const method = editingItem ? "PATCH" : "POST";

      const res = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sku: sku || null,
          barcode: barcode || null,
          name,
          category: category || null,
          unit,
          costPrice: Number(costPrice || 0),
          salePrice: Number(salePrice || 0),
          stockQty: Number(stockQty || 0),
          reorderLevel: Number(reorderLevel || 5),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Failed to save item.");
        return;
      }

      if (editingItem) {
        setItems((prev) =>
          prev
            .map((it) => (it.id === editingItem.id ? data.item : it))
            .sort((a, b) => a.name.localeCompare(b.name))
        );
      } else {
        setItems((prev) =>
          [...prev, data.item].sort((a, b) => a.name.localeCompare(b.name))
        );
      }
      setDrawerOpen(false);
      setEditingItem(null);
      router.refresh();
    } catch {
      setError("Network error while saving item.");
    } finally {
      setSaving(false);
    }
  };

  const handleArchiveItem = async () => {
    if (!editingItem) return;
    setError(null);
    setSaving(true);
    try {
      const res = await fetch(
        `/api/workspaces/${workspaceId}/inventory/${editingItem.id}`,
        { method: "DELETE" }
      );
      if (!res.ok) {
        const data = await res.json();
        setError(data.error ?? "Unable to archive item.");
        return;
      }
      setItems((prev) => prev.filter((it) => it.id !== editingItem.id));
      setDrawerOpen(false);
      setEditingItem(null);
      router.refresh();
    } catch {
      setError("Network error while archiving item.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[var(--text-primary)]">
            Inventory
          </h1>
          <p className="text-xs text-[var(--text-muted)]">
            Manage SKUs, stock quantities, and purchase/sale pricing ({items.length} total items).
          </p>
        </div>

        <Button onClick={openAddDrawer}>
          <Plus className="h-4 w-4" strokeWidth={2} />
          <span>+ Add Item</span>
        </Button>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="grid gap-3 p-4 sm:grid-cols-3">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[var(--text-muted)]"
              strokeWidth={1.75}
            />
            <input
              type="text"
              placeholder="Search name, SKU, or barcode..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-9 w-full rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-card)] pl-9 pr-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none"
            />
          </div>

          <Select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
          >
            <option value="ALL">All Categories</option>
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </Select>

          <Select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="ALL">All Stock Statuses</option>
            <option value="IN_STOCK">In Stock</option>
            <option value="LOW">Low Stock</option>
            <option value="OUT">Out of Stock</option>
          </Select>
        </CardContent>
      </Card>

      {/* Inventory Table */}
      <TableContainer>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>SKU</TableHead>
              <TableHead>Item Name</TableHead>
              <TableHead>Category</TableHead>
              <TableHead>Unit</TableHead>
              <TableHead numeric>Stock Qty</TableHead>
              <TableHead numeric>Cost Price</TableHead>
              <TableHead numeric>Sale Price</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Action</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredItems.length === 0 ? (
              <TableRow>
                <TableCell colSpan={9} className="text-center text-xs text-[var(--text-muted)]">
                  No inventory items match the current filters.
                </TableCell>
              </TableRow>
            ) : (
              filteredItems.map((item) => {
                const isOut = item.stockQty <= 0;
                const isLow = !isOut && item.stockQty <= item.reorderLevel;
                const itemBatches = batchesByItem[item.id] ?? [];

                return (
                  <TableRow key={item.id}>
                    <TableCell className="font-mono text-xs text-[var(--text-muted)]">
                      {item.sku ?? "—"}
                    </TableCell>
                    <TableCell className="font-semibold">
                      {itemBatches.length > 0 ? (
                        <button
                          type="button"
                          onClick={() => setBatchModalItem(item)}
                          className="inline-flex items-center gap-2 text-left text-[var(--text-primary)] hover:text-[var(--accent-primary)] cursor-pointer"
                        >
                          <span className="underline decoration-[var(--border-default)] underline-offset-2 hover:decoration-[var(--accent-primary)]">
                            {item.name}
                          </span>
                          <Badge tone="default">
                            <Layers className="mr-1 h-3 w-3 inline" />
                            {itemBatches.length}{" "}
                            {itemBatches.length === 1 ? "batch" : "batches"}
                          </Badge>
                        </button>
                      ) : (
                        item.name
                      )}
                    </TableCell>
                    <TableCell className="text-xs text-[var(--text-muted)]">
                      {item.category ?? "General"}
                    </TableCell>
                    <TableCell className="text-xs">{item.unit}</TableCell>
                    <TableCell numeric>{item.stockQty}</TableCell>
                    <TableCell numeric>{formatPkr(item.costPrice)}</TableCell>
                    <TableCell numeric>{formatPkr(item.salePrice)}</TableCell>
                    <TableCell>
                      {isOut ? (
                        <Badge tone="negative">Out of Stock</Badge>
                      ) : isLow ? (
                        <Badge tone="warning">Low Stock</Badge>
                      ) : (
                        <Badge tone="positive">In Stock</Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        <Link
                          href={`/${workspaceId}/inventory/${item.id}`}
                          className="inline-flex h-7 items-center gap-1 rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-card)] px-2.5 text-xs font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)]"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          <span>Details</span>
                        </Link>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => openEditDrawer(item)}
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

      {/* Add / Edit Item Drawer */}
      {drawerOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-end bg-black/35">
          <div className="h-full w-full max-w-md overflow-y-auto border-l border-[var(--border-default)] bg-[var(--bg-card)] p-5">
            <Card className="border-0">
              <CardHeader className="px-0 pt-0">
                <CardTitle className="text-base">
                  {editingItem ? "Edit Inventory Item" : "Add Inventory Item"}
                </CardTitle>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  className="rounded-[6px] border border-[var(--border-default)] p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  <X className="h-4 w-4" strokeWidth={1.75} />
                </button>
              </CardHeader>
              <CardContent className="px-0">
                <form onSubmit={handleSaveItem} className="space-y-4">
                  {error ? (
                    <div className="rounded-[8px] border border-[var(--semantic-negative)] bg-[var(--semantic-negative-soft)] px-3 py-2 text-xs text-[var(--semantic-negative)]">
                      {error}
                    </div>
                  ) : null}

                  <Input
                    label="Item Name"
                    placeholder="e.g. Tapal Danedar 900g"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                  />

                  <div className="grid grid-cols-2 gap-3">
                    <Input
                      label="SKU"
                      placeholder="TAP-900"
                      value={sku}
                      onChange={(e) => setSku(e.target.value)}
                    />
                    <Input
                      label="Barcode"
                      placeholder="896100123456"
                      value={barcode}
                      onChange={(e) => setBarcode(e.target.value)}
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <Input
                      label="Category"
                      placeholder="Tea & Beverages"
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                    />
                    <Select
                      label="Unit"
                      value={unit}
                      onChange={(e) => setUnit(e.target.value)}
                    >
                      <option value="PCS">PCS</option>
                      <option value="KG">KG</option>
                      <option value="GRAM">GRAM</option>
                      <option value="PACK">PACK</option>
                      <option value="BOX">BOX</option>
                      <option value="BAG">BAG</option>
                      <option value="STRIP">STRIP</option>
                    </Select>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <Input
                      label="Cost Price (Rs.)"
                      type="number"
                      min="0"
                      step="0.01"
                      value={costPrice}
                      onChange={(e) => setCostPrice(e.target.value)}
                      required
                    />
                    <Input
                      label="Sale Price (Rs.)"
                      type="number"
                      min="0"
                      step="0.01"
                      value={salePrice}
                      onChange={(e) => setSalePrice(e.target.value)}
                      required
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <Input
                      label="Stock Qty"
                      type="number"
                      min="0"
                      step="0.001"
                      value={stockQty}
                      onChange={(e) => setStockQty(e.target.value)}
                    />
                    <Input
                      label="Reorder Level"
                      type="number"
                      min="0"
                      step="0.001"
                      value={reorderLevel}
                      onChange={(e) => setReorderLevel(e.target.value)}
                    />
                  </div>

                  <div className="flex items-center justify-between gap-2 border-t border-[var(--border-default)] pt-4">
                    {editingItem ? (
                      <Button
                        variant="danger"
                        size="sm"
                        disabled={saving}
                        onClick={handleArchiveItem}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>Archive</span>
                      </Button>
                    ) : (
                      <span />
                    )}
                    <div className="flex items-center gap-2">
                      <Button
                        variant="secondary"
                        onClick={() => setDrawerOpen(false)}
                      >
                        Cancel
                      </Button>
                      <Button type="submit" disabled={saving}>
                        {saving
                          ? "Saving..."
                          : editingItem
                            ? "Update Item"
                            : "Save Item"}
                      </Button>
                    </div>
                  </div>
                </form>
              </CardContent>
            </Card>
          </div>
        </div>
      ) : null}

      {/* Item Batches Modal */}
      {batchModalItem ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-4xl rounded-[12px] border border-[var(--border-default)] bg-[var(--bg-card)]">
            <div className="flex items-center justify-between border-b border-[var(--border-default)] px-5 py-4">
              <div>
                <h2 className="text-base font-bold text-[var(--text-primary)]">
                  {batchModalItem.name} — Batch History
                </h2>
                <p className="text-xs text-[var(--text-muted)]">
                  Total Stock On Hand:{" "}
                  <span className="font-semibold tabular-nums text-[var(--text-primary)]">
                    {batchModalItem.stockQty} {batchModalItem.unit}
                  </span>{" "}
                  across{" "}
                  <span className="font-semibold tabular-nums text-[var(--text-primary)]">
                    {(batchesByItem[batchModalItem.id] ?? []).length}
                  </span>{" "}
                  recorded batches
                </p>
              </div>
              <button
                type="button"
                onClick={() => setBatchModalItem(null)}
                className="rounded-[6px] border border-[var(--border-default)] p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                <X className="h-4 w-4" strokeWidth={1.75} />
              </button>
            </div>
            <div className="max-h-[70vh] overflow-y-auto p-5">
              <TableContainer className="border border-[var(--border-default)] rounded-[8px]">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Batch #</TableHead>
                      <TableHead>Received</TableHead>
                      <TableHead>Vendor / Mfr</TableHead>
                      <TableHead>Expiry</TableHead>
                      <TableHead numeric>Qty</TableHead>
                      <TableHead numeric>Cost Rate</TableHead>
                      <TableHead numeric>MRP</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {(batchesByItem[batchModalItem.id] ?? []).map((b) => {
                      const expMs = new Date(b.expiryDate).getTime();
                      const daysLeft = Math.ceil(
                        (expMs - nowMs) / (1000 * 60 * 60 * 24)
                      );
                      const isExpired = daysLeft <= 0;
                      const isCritical = daysLeft > 0 && daysLeft <= 30;
                      const isWarning = daysLeft > 30 && daysLeft <= 90;

                      return (
                        <TableRow key={b.id}>
                          <TableCell className="font-mono text-xs font-semibold">
                            {b.batchNumber}
                          </TableCell>
                          <TableCell className="text-xs text-[var(--text-muted)] tabular-nums">
                            {new Date(b.receivedAt).toLocaleDateString("en-PK", {
                              day: "2-digit",
                              month: "short",
                              year: "numeric",
                            })}
                          </TableCell>
                          <TableCell className="text-xs">
                            <div className="font-medium text-[var(--text-primary)]">
                              {b.vendorName ?? "Walk-in / Unassigned"}
                            </div>
                            {b.manufacturer ? (
                              <div className="text-[11px] text-[var(--text-muted)]">
                                Mfr: {b.manufacturer}
                              </div>
                            ) : null}
                          </TableCell>
                          <TableCell className="text-xs">
                            <div className="flex items-center gap-2">
                              <span className="tabular-nums">
                                {new Date(b.expiryDate).toLocaleDateString(
                                  "en-PK",
                                  {
                                    month: "short",
                                    year: "numeric",
                                  }
                                )}
                              </span>
                              {isExpired ? (
                                <Badge tone="negative">Expired</Badge>
                              ) : isCritical ? (
                                <Badge tone="negative">{daysLeft}d</Badge>
                              ) : isWarning ? (
                                <Badge tone="warning">{daysLeft}d</Badge>
                              ) : (
                                <Badge tone="positive">Valid</Badge>
                              )}
                            </div>
                          </TableCell>
                          <TableCell numeric className="font-semibold">
                            {b.quantityOnHand}
                          </TableCell>
                          <TableCell numeric>
                            {formatPkr(b.purchaseRate)}
                          </TableCell>
                          <TableCell numeric>{formatPkr(b.mrp)}</TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </TableContainer>
              <div className="mt-4 flex justify-end">
                <Button
                  variant="secondary"
                  onClick={() => setBatchModalItem(null)}
                >
                  Close
                </Button>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
