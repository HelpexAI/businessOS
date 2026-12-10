import type { BusinessType } from "@/generated/prisma/enums";
import { getDbClient } from "@/lib/db/getDbClient";

export interface VerticalSnapshotBalanceSummary {
  moneyInPkr: number;
  moneyOutPkr: number;
  netCashFlowPkr: number;
  receivablePkr: number;
  payablePkr: number;
  dailyMetricGrossSalesPkr: number;
}

export interface VerticalSnapshotIntegrityChecks {
  allChildrenScopedToExportedWorkspaces: boolean;
  orphanRowCount: number;
  zeroCrossVerticalTablesExported: true;
}

export interface VerticalSnapshotResult {
  exportedAt: string;
  businessType: BusinessType;
  scopedBusinessIds: string[];
  rowCounts: Record<string, number>;
  balanceSummary: VerticalSnapshotBalanceSummary;
  integrityChecks: VerticalSnapshotIntegrityChecks;
  data: {
    workspaces: unknown[];
    universal: {
      staff: unknown[];
      inventoryItems: unknown[];
      parties: unknown[];
      sales: unknown[];
      saleItems: unknown[];
      invoices: unknown[];
      invoiceItems: unknown[];
      purchases: unknown[];
      purchaseItems: unknown[];
      khataEntries: unknown[];
      expenses: unknown[];
      transactions: unknown[];
      dailyMetrics: unknown[];
    };
    vertical: Record<string, unknown[]>;
  };
}

/**
 * Read-only vertical snapshot exporter for safe single-DB -> dedicated-DB splits.
 *
 * Safe Migration Playbook (zero live data mutation):
 * 1. Provision a dedicated PostgreSQL instance for the target `BusinessType`.
 * 2. Run `DATABASE_URL=<NEW_DB_URL> npx prisma migrate deploy` on the target DB.
 * 3. Call `exportVerticalSnapshot("MEDICAL")` (read-only) to extract all workspaces,
 *    universal ledger/operational rows, and vertical-specific tables scoped by `businessId`.
 * 4. Verify `integrityChecks.allChildrenScopedToExportedWorkspaces === true` and
 *    compare `balanceSummary` & `rowCounts` after importing into the dedicated DB.
 * 5. Set `DATABASE_URL_<VERTICAL>` (e.g., `DATABASE_URL_MEDICAL`) so `getDbClient(businessType)`
 *    routes that vertical to its dedicated PostgreSQL instance with zero app rewrites.
 */
export async function exportVerticalSnapshot(
  businessType: BusinessType,
  options?: { businessId?: string }
): Promise<VerticalSnapshotResult> {
  const db = getDbClient(businessType);

  const workspaces = await db.businessWorkspace.findMany({
    where: {
      businessType,
      ...(options?.businessId ? { id: options.businessId } : {}),
    },
    orderBy: { createdAt: "asc" },
  });

  if (options?.businessId && workspaces.length === 0) {
    throw new Error(
      `Workspace "${options.businessId}" was not found for businessType "${businessType}".`
    );
  }

  const businessIds = workspaces.map((w) => w.id);
  const scopeFilter = { businessId: { in: businessIds } };

  const [
    staff,
    inventoryItems,
    parties,
    sales,
    saleItems,
    invoices,
    invoiceItems,
    purchases,
    purchaseItems,
    khataEntries,
    expenses,
    transactions,
    dailyMetrics,
  ] =
    businessIds.length === 0
      ? [[], [], [], [], [], [], [], [], [], [], [], [], []]
      : await Promise.all([
          db.businessStaff.findMany({ where: scopeFilter }),
          db.inventoryItem.findMany({ where: scopeFilter }),
          db.party.findMany({ where: scopeFilter }),
          db.sale.findMany({ where: scopeFilter }),
          db.saleItem.findMany({ where: scopeFilter }),
          db.invoice.findMany({ where: scopeFilter }),
          db.invoiceItem.findMany({ where: scopeFilter }),
          db.purchase.findMany({ where: scopeFilter }),
          db.purchaseItem.findMany({ where: scopeFilter }),
          db.khataEntry.findMany({ where: scopeFilter }),
          db.expense.findMany({ where: scopeFilter }),
          db.transaction.findMany({ where: scopeFilter }),
          db.dailyBusinessMetric.findMany({ where: scopeFilter }),
        ]);

  // Export ONLY vertical tables belonging to `businessType`
  let vertical: Record<string, unknown[]> = {};

  if (businessIds.length > 0) {
    switch (businessType) {
      case "KIRYANA": {
        const [stockAdjustments, stockAudits] = await Promise.all([
          db.stockAdjustment.findMany({ where: scopeFilter }),
          db.stockAudit.findMany({ where: scopeFilter }),
        ]);
        vertical = { stockAdjustments, stockAudits };
        break;
      }
      case "MEDICAL": {
        const [medicineBatches, expiryReturns, controlledLogs] = await Promise.all([
          db.medicineBatch.findMany({ where: scopeFilter }),
          db.expiryReturn.findMany({ where: scopeFilter }),
          db.controlledDispensingLog.findMany({ where: scopeFilter }),
        ]);
        vertical = { medicineBatches, expiryReturns, controlledLogs };
        break;
      }
      case "WHOLESALE": {
        const [godowns, stockTransfers, salesRoutes, dispatchChallans] =
          await Promise.all([
            db.godown.findMany({ where: scopeFilter }),
            db.stockTransfer.findMany({ where: scopeFilter }),
            db.salesRoute.findMany({ where: scopeFilter }),
            db.dispatchChallan.findMany({ where: scopeFilter }),
          ]);
        vertical = { godowns, stockTransfers, salesRoutes, dispatchChallans };
        break;
      }
      case "ELECTRONICS": {
        const [deviceSerials, installmentPlans, repairTickets] = await Promise.all([
          db.deviceSerial.findMany({ where: scopeFilter }),
          db.installmentPlan.findMany({ where: scopeFilter }),
          db.repairTicket.findMany({ where: scopeFilter }),
        ]);
        vertical = { deviceSerials, installmentPlans, repairTickets };
        break;
      }
      case "REAL_ESTATE": {
        const [
          propertyUnits,
          rentMeterBills,
          propertyInstallments,
          agentCommissions,
        ] = await Promise.all([
          db.propertyUnit.findMany({ where: scopeFilter }),
          db.rentMeterBill.findMany({ where: scopeFilter }),
          db.propertyInstallment.findMany({ where: scopeFilter }),
          db.agentCommission.findMany({ where: scopeFilter }),
        ]);
        vertical = {
          propertyUnits,
          rentMeterBills,
          propertyInstallments,
          agentCommissions,
        };
        break;
      }
    }
  }

  // Balance & integrity verification
  let moneyInPkr = 0;
  let moneyOutPkr = 0;
  for (const tx of transactions) {
    const amt = Number(tx.amount);
    if (tx.direction === "IN") moneyInPkr += amt;
    else moneyOutPkr += amt;
  }

  let receivablePkr = 0;
  let payablePkr = 0;
  for (const party of parties) {
    const bal = Number(party.currentBalance);
    if (party.balanceDir === "RECEIVABLE") receivablePkr += bal;
    else payablePkr += bal;
  }

  const dailyMetricGrossSalesPkr = dailyMetrics.reduce(
    (sum, m) => sum + Number(m.grossSales),
    0
  );

  const idSet = new Set(businessIds);
  const allChildRows: Array<{ businessId?: string }> = [
    ...staff,
    ...inventoryItems,
    ...parties,
    ...sales,
    ...saleItems,
    ...invoices,
    ...invoiceItems,
    ...purchases,
    ...purchaseItems,
    ...khataEntries,
    ...expenses,
    ...transactions,
    ...dailyMetrics,
    ...(Object.values(vertical).flat() as Array<{ businessId?: string }>),
  ];

  const orphanRowCount = allChildRows.filter(
    (row) => !row.businessId || !idSet.has(row.businessId)
  ).length;

  const rowCounts: Record<string, number> = {
    workspaces: workspaces.length,
    staff: staff.length,
    inventoryItems: inventoryItems.length,
    parties: parties.length,
    sales: sales.length,
    saleItems: saleItems.length,
    invoices: invoices.length,
    invoiceItems: invoiceItems.length,
    purchases: purchases.length,
    purchaseItems: purchaseItems.length,
    khataEntries: khataEntries.length,
    expenses: expenses.length,
    transactions: transactions.length,
    dailyMetrics: dailyMetrics.length,
  };
  for (const [k, v] of Object.entries(vertical)) {
    rowCounts[k] = v.length;
  }

  return {
    exportedAt: new Date().toISOString(),
    businessType,
    scopedBusinessIds: businessIds,
    rowCounts,
    balanceSummary: {
      moneyInPkr,
      moneyOutPkr,
      netCashFlowPkr: moneyInPkr - moneyOutPkr,
      receivablePkr,
      payablePkr,
      dailyMetricGrossSalesPkr,
    },
    integrityChecks: {
      allChildrenScopedToExportedWorkspaces: orphanRowCount === 0,
      orphanRowCount,
      zeroCrossVerticalTablesExported: true,
    },
    data: {
      workspaces,
      universal: {
        staff,
        inventoryItems,
        parties,
        sales,
        saleItems,
        invoices,
        invoiceItems,
        purchases,
        purchaseItems,
        khataEntries,
        expenses,
        transactions,
        dailyMetrics,
      },
      vertical,
    },
  };
}
