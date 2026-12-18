import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import {
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui";
import { formatPkr } from "@/lib/format";
import { requireWorkspaceAccess } from "@/lib/guards/workspaceGuard";

function formatShortDate(date: Date): string {
  return new Intl.DateTimeFormat("en-PK", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface VendorAggregate {
  vendorKey: string;
  vendorName: string;
  vendorPhone: string | null;
  entryCount: number;
  totalQty: number;
  totalSpend: number;
  lastCost: number;
  lastPurchasedAt: Date;
}

interface PurchaseHistoryRow {
  id: string;
  date: Date;
  refNo: string;
  vendorName: string;
  vendorPhone: string | null;
  qty: number;
  unitCost: number;
  lineTotal: number;
  status: string;
  sourceLabel: "Purchase Bill" | "Batch Intake";
}

async function InventoryDetailLoader({
  params,
}: {
  params: Promise<{ workspaceId: string; itemId: string }>;
}) {
  const { workspaceId, itemId } = await params;
  const { workspace, db } = await requireWorkspaceAccess(workspaceId, "inventory");

  if (!UUID_REGEX.test(itemId)) {
    notFound();
  }

  const item = await db.inventoryItem.findFirst({
    where: {
      id: itemId,
      businessId: workspace.id,
    },
  });

  if (!item) {
    notFound();
  }

  const [purchaseItems, medicineBatches] = await Promise.all([
    db.purchaseItem.findMany({
      where: {
        businessId: workspace.id,
        inventoryItemId: item.id,
      },
      include: {
        purchase: {
          include: {
            party: {
              select: {
                id: true,
                name: true,
                phone: true,
              },
            },
          },
        },
      },
      orderBy: {
        purchase: {
          purchasedAt: "desc",
        },
      },
    }),
    workspace.businessType === "MEDICAL"
      ? db.medicineBatch.findMany({
          where: {
            businessId: workspace.id,
            inventoryItemId: item.id,
          },
          orderBy: {
            receivedAt: "desc",
          },
        })
      : Promise.resolve([]),
  ]);

  const historyRows: PurchaseHistoryRow[] = [];

  for (const pi of purchaseItems) {
    if (pi.purchase.status === "CANCELLED") continue;
    historyRows.push({
      id: `pur-${pi.id}`,
      date: pi.purchase.purchasedAt,
      refNo: pi.purchase.billNo,
      vendorName: pi.purchase.party?.name ?? "Walk-in / Cash Supplier",
      vendorPhone: pi.purchase.party?.phone ?? null,
      qty: Number(pi.quantity),
      unitCost: Number(pi.unitCost),
      lineTotal: Number(pi.lineTotal),
      status: pi.purchase.status,
      sourceLabel: "Purchase Bill",
    });
  }

  for (const batch of medicineBatches) {
    const qty = Number(batch.quantityOnHand);
    const rate = Number(batch.purchaseRate);
    historyRows.push({
      id: `batch-${batch.id}`,
      date: batch.receivedAt,
      refNo: batch.batchNumber,
      vendorName: batch.vendorName?.trim() || "Unspecified Distributor",
      vendorPhone: null,
      qty,
      unitCost: rate,
      lineTotal: qty * rate,
      status: "RECEIVED",
      sourceLabel: "Batch Intake",
    });
  }

  historyRows.sort((a, b) => b.date.getTime() - a.date.getTime());

  const vendorMap = new Map<string, VendorAggregate>();
  let totalPurchasedQty = 0;
  let totalPurchasedSpend = 0;

  for (const row of historyRows) {
    totalPurchasedQty += row.qty;
    totalPurchasedSpend += row.lineTotal;

    const key = row.vendorName.trim().toLowerCase();
    const existing = vendorMap.get(key);
    if (!existing) {
      vendorMap.set(key, {
        vendorKey: key,
        vendorName: row.vendorName,
        vendorPhone: row.vendorPhone,
        entryCount: 1,
        totalQty: row.qty,
        totalSpend: row.lineTotal,
        lastCost: row.unitCost,
        lastPurchasedAt: row.date,
      });
    } else {
      existing.entryCount += 1;
      existing.totalQty += row.qty;
      existing.totalSpend += row.lineTotal;
      if (!existing.vendorPhone && row.vendorPhone) {
        existing.vendorPhone = row.vendorPhone;
      }
    }
  }

  const vendorSummaries = Array.from(vendorMap.values()).sort(
    (a, b) => b.totalSpend - a.totalSpend
  );

  const stockQty = Number(item.stockQty);
  const reorderLevel = Number(item.reorderLevel);
  const isOut = stockQty <= 0;
  const isLow = !isOut && stockQty <= reorderLevel;

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <Link
            href={`/${workspace.id}/inventory`}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.75} />
            <span>Back to Inventory</span>
          </Link>
          <div className="mt-2 flex flex-wrap items-center gap-2.5">
            <h1 className="text-xl font-bold tracking-tight text-[var(--text-primary)]">
              {item.name}
            </h1>
            {isOut ? (
              <Badge tone="negative">Out of Stock</Badge>
            ) : isLow ? (
              <Badge tone="warning">Low Stock</Badge>
            ) : (
              <Badge tone="positive">In Stock</Badge>
            )}
          </div>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            SKU: <span className="font-mono">{item.sku ?? "—"}</span>
            {item.barcode ? (
              <>
                {" "}
                • Barcode: <span className="font-mono">{item.barcode}</span>
              </>
            ) : null}{" "}
            • Category: {item.category ?? "General"} • Unit: {item.unit}
          </p>
        </div>
      </div>

      {/* Item KPI Strip */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-medium text-[var(--text-muted)]">Stock on Hand</p>
            <p className="mt-1.5 text-[28px] font-bold leading-none tabular-nums text-[var(--text-primary)]">
              {stockQty} {item.unit}
            </p>
            <p className="mt-2 text-[11px] text-[var(--text-muted)] tabular-nums">
              Reorder level: {reorderLevel} {item.unit}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-medium text-[var(--text-muted)]">
              Current Cost / Sale
            </p>
            <p className="mt-1.5 text-[28px] font-bold leading-none tabular-nums text-[var(--text-primary)]">
              {formatPkr(Number(item.costPrice))}
            </p>
            <p className="mt-2 text-[11px] text-[var(--text-muted)] tabular-nums">
              Sale Price: {formatPkr(Number(item.salePrice))}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-medium text-[var(--text-muted)]">
              Total Purchased Qty
            </p>
            <p className="mt-1.5 text-[28px] font-bold leading-none tabular-nums text-[var(--accent-primary)]">
              {totalPurchasedQty} {item.unit}
            </p>
            <p className="mt-2 text-[11px] text-[var(--text-muted)] tabular-nums">
              Across {vendorSummaries.length}{" "}
              {vendorSummaries.length === 1 ? "vendor" : "vendors"}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-medium text-[var(--text-muted)]">
              Total Purchase Value
            </p>
            <p className="mt-1.5 text-[28px] font-bold leading-none tabular-nums text-[var(--text-primary)]">
              {formatPkr(totalPurchasedSpend)}
            </p>
            <p className="mt-2 text-[11px] text-[var(--text-muted)] tabular-nums">
              {historyRows.length} purchase{" "}
              {historyRows.length === 1 ? "entry" : "entries"}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Purchase Summary by Vendor */}
      <Card>
        <CardHeader>
          <div>
            <CardTitle>Purchases by Vendor</CardTitle>
            <CardDescription>
              Cumulative quantity, average cost, and latest purchase rate from each supplier
            </CardDescription>
          </div>
          <Badge tone="default" className="tabular-nums">
            {vendorSummaries.length} {vendorSummaries.length === 1 ? "Vendor" : "Vendors"}
          </Badge>
        </CardHeader>
        <CardContent className="p-0">
          <TableContainer className="rounded-none border-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Vendor</TableHead>
                  <TableHead>Phone</TableHead>
                  <TableHead numeric>Purchases</TableHead>
                  <TableHead numeric>Total Qty</TableHead>
                  <TableHead numeric>Avg Unit Cost</TableHead>
                  <TableHead numeric>Last Rate</TableHead>
                  <TableHead numeric>Total Spend</TableHead>
                  <TableHead>Last Purchase</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {vendorSummaries.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={8} className="text-center text-xs text-[var(--text-muted)]">
                      No vendor purchases recorded for this item yet.
                    </TableCell>
                  </TableRow>
                ) : (
                  vendorSummaries.map((v) => {
                    const avgCost = v.totalQty > 0 ? v.totalSpend / v.totalQty : 0;
                    return (
                      <TableRow key={v.vendorKey}>
                        <TableCell className="font-semibold text-[var(--text-primary)]">
                          {v.vendorName}
                        </TableCell>
                        <TableCell className="text-xs text-[var(--text-muted)] tabular-nums">
                          {v.vendorPhone ?? "—"}
                        </TableCell>
                        <TableCell numeric>{v.entryCount}</TableCell>
                        <TableCell numeric>
                          {v.totalQty} {item.unit}
                        </TableCell>
                        <TableCell numeric>{formatPkr(avgCost)}</TableCell>
                        <TableCell numeric>{formatPkr(v.lastCost)}</TableCell>
                        <TableCell numeric className="font-semibold">
                          {formatPkr(v.totalSpend)}
                        </TableCell>
                        <TableCell className="text-xs text-[var(--text-muted)] tabular-nums">
                          {formatShortDate(v.lastPurchasedAt)}
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </TableContainer>
        </CardContent>
      </Card>

      {/* Chronological Purchase History */}
      <Card>
        <CardHeader>
          <div>
            <CardTitle>Item Purchase History</CardTitle>
            <CardDescription>
              Every purchase bill and stock intake recorded for {item.name}
            </CardDescription>
          </div>
          <Badge tone="accent" className="tabular-nums">
            {historyRows.length} Records
          </Badge>
        </CardHeader>
        <CardContent className="p-0">
          <TableContainer className="rounded-none border-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Reference #</TableHead>
                  <TableHead>Source</TableHead>
                  <TableHead>Vendor</TableHead>
                  <TableHead numeric>Qty</TableHead>
                  <TableHead numeric>Unit Cost</TableHead>
                  <TableHead numeric>Line Total</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {historyRows.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={8} className="text-center text-xs text-[var(--text-muted)]">
                      No purchase history recorded for this item yet.
                    </TableCell>
                  </TableRow>
                ) : (
                  historyRows.map((row) => (
                    <TableRow key={row.id}>
                      <TableCell className="text-xs text-[var(--text-muted)] tabular-nums">
                        {formatShortDate(row.date)}
                      </TableCell>
                      <TableCell className="font-mono text-xs font-semibold text-[var(--text-primary)]">
                        {row.refNo}
                      </TableCell>
                      <TableCell>
                        <Badge tone="default">{row.sourceLabel}</Badge>
                      </TableCell>
                      <TableCell className="font-medium text-[var(--text-primary)]">
                        {row.vendorName}
                      </TableCell>
                      <TableCell numeric>
                        {row.qty} {item.unit}
                      </TableCell>
                      <TableCell numeric>{formatPkr(row.unitCost)}</TableCell>
                      <TableCell numeric className="font-semibold">
                        {formatPkr(row.lineTotal)}
                      </TableCell>
                      <TableCell>
                        <Badge tone={row.status === "RECEIVED" ? "positive" : "warning"}>
                          {row.status}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </TableContainer>
        </CardContent>
      </Card>
    </div>
  );
}

export default function InventoryDetailPage({
  params,
}: {
  params: Promise<{ workspaceId: string; itemId: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="rounded-[12px] border border-[var(--border-default)] bg-[var(--bg-card)] p-6 text-xs text-[var(--text-muted)]">
          Loading item purchase history...
        </div>
      }
    >
      <InventoryDetailLoader params={params} />
    </Suspense>
  );
}
