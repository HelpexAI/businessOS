import { Prisma } from "@/generated/prisma/client";
import type {
  InvoiceType,
  KhataDirection,
  KhataEntryType,
  LedgerAccount,
  PaymentMethod,
  PropertyUnitType,
  TransactionDirection,
  TransactionSource,
} from "@/generated/prisma/enums";
import type { DbClient } from "@/lib/db/getDbClient";

type TxClient = Prisma.TransactionClient;

export function toDateBucket(date: Date = new Date()): Date {
  return new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate())
  );
}

export function generateDocCode(prefix: string): string {
  const ts = Date.now().toString(36).toUpperCase().slice(-5);
  const rand = Math.random().toString(36).toUpperCase().slice(2, 6);
  return `${prefix}-${ts}${rand}`;
}

export function accountToPaymentMethod(account: LedgerAccount): PaymentMethod {
  switch (account) {
    case "RAAST_BANK":
      return "BANK_TRANSFER";
    case "EASYPAISA_JAZZCASH":
      return "EASYPAISA";
    default:
      return "CASH";
  }
}

export function paymentMethodToAccount(method: PaymentMethod): LedgerAccount {
  switch (method) {
    case "BANK_TRANSFER":
    case "CARD":
    case "CHEQUE":
      return "RAAST_BANK";
    case "EASYPAISA":
    case "JAZZCASH":
      return "EASYPAISA_JAZZCASH";
    default:
      return "CASH";
  }
}

export interface DailyMetricDelta {
  salesCount?: number;
  grossSalesPkr?: number;
  cogsPkr?: number;
  expensesPkr?: number;
  purchasesPkr?: number;
  moneyInPkr?: number;
  moneyOutPkr?: number;
  udhaarAddedPkr?: number;
  udhaarCollectedPkr?: number;
}

export async function upsertDailyMetric(
  tx: TxClient,
  businessId: string,
  date: Date,
  delta: DailyMetricDelta
) {
  const metricDate = toDateBucket(date);
  const salesCount = delta.salesCount ?? 0;
  const grossSalesPkr = delta.grossSalesPkr ?? 0;
  const cogsPkr = delta.cogsPkr ?? 0;
  const expensesPkr = delta.expensesPkr ?? 0;
  const purchasesPkr = delta.purchasesPkr ?? 0;
  const moneyInPkr = delta.moneyInPkr ?? 0;
  const moneyOutPkr = delta.moneyOutPkr ?? 0;
  const udhaarAddedPkr = delta.udhaarAddedPkr ?? 0;
  const udhaarCollectedPkr = delta.udhaarCollectedPkr ?? 0;
  const estimatedProfitDelta = grossSalesPkr - cogsPkr - expensesPkr;

  return tx.dailyBusinessMetric.upsert({
    where: {
      businessId_metricDate: {
        businessId,
        metricDate,
      },
    },
    create: {
      businessId,
      metricDate,
      salesCount,
      grossSales: grossSalesPkr,
      cogsTotal: cogsPkr,
      expensesTotal: expensesPkr,
      purchasesTotal: purchasesPkr,
      cashInTotal: moneyInPkr,
      cashOutTotal: moneyOutPkr,
      khataIssued: udhaarAddedPkr,
      khataCollected: udhaarCollectedPkr,
      estimatedProfit: estimatedProfitDelta,
    },
    update: {
      salesCount: { increment: salesCount },
      grossSales: { increment: grossSalesPkr },
      cogsTotal: { increment: cogsPkr },
      expensesTotal: { increment: expensesPkr },
      purchasesTotal: { increment: purchasesPkr },
      cashInTotal: { increment: moneyInPkr },
      cashOutTotal: { increment: moneyOutPkr },
      khataIssued: { increment: udhaarAddedPkr },
      khataCollected: { increment: udhaarCollectedPkr },
      estimatedProfit: { increment: estimatedProfitDelta },
    },
  });
}

export async function appendLedgerTransaction(
  tx: TxClient,
  input: {
    businessId: string;
    partyId?: string | null;
    partyName?: string | null;
    direction: TransactionDirection;
    source: TransactionSource;
    account: LedgerAccount;
    paymentMethod?: PaymentMethod;
    amountPkr: number;
    referenceCode?: string | null;
    referenceId?: string | null;
    description?: string | null;
    occurredAt?: Date;
  }
) {
  if (input.amountPkr <= 0) {
    return null;
  }

  return tx.transaction.create({
    data: {
      businessId: input.businessId,
      partyId: input.partyId ?? null,
      partyName: input.partyName ?? null,
      txnCode: generateDocCode("TXN"),
      direction: input.direction,
      source: input.source,
      account: input.account,
      paymentMethod: input.paymentMethod ?? accountToPaymentMethod(input.account),
      amount: input.amountPkr,
      referenceNo: input.referenceCode ?? null,
      referenceId: input.referenceId ?? null,
      description: input.description ?? null,
      occurredAt: input.occurredAt ?? new Date(),
    },
  });
}

/**
 * Updates Party balance using signed representation:
 * +amount => RECEIVABLE (party owes business / Udhaar)
 * -amount => PAYABLE (business owes party / Supplier due)
 */
export async function applySignedPartyBalance(
  tx: TxClient,
  params: {
    businessId: string;
    partyId: string;
    signedDelta: number;
    entryDirection: KhataDirection;
    entryType: KhataEntryType;
    amountPkr: number;
    referenceNo?: string | null;
    description?: string | null;
    entryDate?: Date;
  }
) {
  const party = await tx.party.findFirst({
    where: { id: params.partyId, businessId: params.businessId },
  });
  if (!party) {
    throw new Error("Party not found in this workspace.");
  }

  const currentSigned =
    party.balanceDir === "PAYABLE"
      ? -Number(party.currentBalance)
      : Number(party.currentBalance);

  const nextSigned = currentSigned + params.signedDelta;
  const nextDir: KhataDirection = nextSigned < 0 ? "PAYABLE" : "RECEIVABLE";
  const nextAbs = Math.abs(nextSigned);

  const updatedParty = await tx.party.update({
    where: { id: party.id },
    data: {
      currentBalance: nextAbs,
      balanceDir: nextDir,
    },
  });

  const entry = await tx.khataEntry.create({
    data: {
      businessId: params.businessId,
      partyId: party.id,
      direction: params.entryDirection,
      entryType: params.entryType,
      amount: params.amountPkr,
      balanceAfter: nextAbs,
      referenceNo: params.referenceNo ?? null,
      description: params.description ?? null,
      entryDate: params.entryDate ?? new Date(),
    },
  });

  return { party: updatedParty, entry };
}

// ============================================================================
// 1. POS SALE (HOLD OR COMPLETE)
// ============================================================================

export interface PosSaleItemInput {
  inventoryItemId?: string | null;
  itemName: string;
  unit?: string;
  quantity: number;
  unitPrice: number;
  costPrice?: number;
}

export interface PosSplitLeg {
  account: LedgerAccount;
  amountPkr: number;
}

export interface PostPosSaleInput {
  businessId: string;
  partyId?: string | null;
  holdSaleId?: string | null;
  status: "COMPLETED" | "HOLD";
  paymentMode: "CASH" | "RAAST_BANK" | "EASYPAISA_JAZZCASH" | "UDHAAR" | "SPLIT";
  discountPkr: number;
  cashReceivedPkr: number;
  splitLegs?: PosSplitLeg[];
  receiptFormat: "THERMAL_80MM" | "A4";
  cashierName?: string;
  notes?: string;
  items: PosSaleItemInput[];
}

export async function postPosSale(db: DbClient, input: PostPosSaleInput) {
  return db.$transaction(async (tx) => {
    const subtotal = input.items.reduce(
      (sum, item) => sum + item.quantity * item.unitPrice,
      0
    );
    const discountTotal = Math.max(0, Math.min(input.discountPkr, subtotal));
    const grandTotal = Math.max(0, subtotal - discountTotal);

    let partyName = "Walk-in Customer";
    if (input.partyId) {
      const party = await tx.party.findFirst({
        where: { id: input.partyId, businessId: input.businessId },
        select: { id: true, name: true },
      });
      if (!party) {
        throw new Error("Selected customer not found in this workspace.");
      }
      partyName = party.name;
    }

    // Resolve cost prices & verify/deduct stock on COMPLETED
    let cogsPkr = 0;
    const resolvedItems: Array<PosSaleItemInput & { resolvedCost: number }> = [];

    for (const line of input.items) {
      let resolvedCost = line.costPrice ?? 0;
      if (line.inventoryItemId) {
        const inv = await tx.inventoryItem.findFirst({
          where: { id: line.inventoryItemId, businessId: input.businessId },
        });
        if (!inv) {
          throw new Error(`Inventory item "${line.itemName}" not found.`);
        }
        resolvedCost = Number(inv.costPrice);

        if (input.status === "COMPLETED") {
          const available = Number(inv.stockQty);
          if (available <= 0 || available < line.quantity) {
            throw new Error(
              available <= 0
                ? `"${inv.name}" is out of stock and cannot be sold.`
                : `Insufficient stock for "${inv.name}" (available: ${available} ${inv.unit}).`
            );
          }
          await tx.inventoryItem.update({
            where: { id: inv.id },
            data: {
              stockQty: { decrement: line.quantity },
            },
          });
        }
      }
      cogsPkr += resolvedCost * line.quantity;
      resolvedItems.push({ ...line, resolvedCost });
    }

    let paidAmount = 0;
    let changeAmount = 0;
    let paymentMethod: PaymentMethod = "CASH";

    if (input.status === "COMPLETED") {
      if (input.paymentMode === "UDHAAR") {
        if (!input.partyId) {
          throw new Error("Please select a customer for Udhaar (Khata) billing.");
        }
        paidAmount = Math.max(0, Math.min(input.cashReceivedPkr, grandTotal));
        paymentMethod = "CREDIT_KHATA";
      } else if (input.paymentMode === "SPLIT") {
        const splitSum = (input.splitLegs ?? []).reduce(
          (s, l) => s + Math.max(0, l.amountPkr),
          0
        );
        paidAmount = Math.min(splitSum, grandTotal);
        changeAmount = Math.max(0, splitSum - grandTotal);
        paymentMethod = "SPLIT";
      } else {
        paidAmount = Math.min(Math.max(0, input.cashReceivedPkr), grandTotal);
        changeAmount = Math.max(0, input.cashReceivedPkr - grandTotal);
        paymentMethod = accountToPaymentMethod(input.paymentMode);
      }
    }

    const unpaidBalance = Math.max(0, grandTotal - paidAmount);
    if (input.status === "COMPLETED" && unpaidBalance > 0 && !input.partyId) {
      throw new Error(
        "Received amount is less than bill total. Select a customer to record remaining Udhaar."
      );
    }

    const receiptNo = generateDocCode(input.status === "HOLD" ? "HLD" : "POS");
    const soldAt = new Date();

    const receiptData: Prisma.InputJsonValue = {
      receiptNo,
      partyName,
      paymentMode: input.paymentMode,
      subtotal,
      discountTotal,
      grandTotal,
      paidAmount,
      changeAmount,
      unpaidBalance,
      splitLegs: (input.splitLegs ?? []).map((leg) => ({
        account: leg.account,
        amountPkr: leg.amountPkr,
      })),
      items: resolvedItems.map((i) => ({
        name: i.itemName,
        unit: i.unit ?? "PCS",
        qty: i.quantity,
        rate: i.unitPrice,
        total: i.quantity * i.unitPrice,
      })),
    };

    if (input.holdSaleId) {
      await tx.sale.deleteMany({
        where: { id: input.holdSaleId, businessId: input.businessId, status: "HOLD" },
      });
    }

    const sale = await tx.sale.create({
      data: {
        businessId: input.businessId,
        partyId: input.partyId ?? null,
        receiptNo,
        status: input.status,
        paymentMethod,
        subtotal,
        discountTotal,
        taxTotal: 0,
        grandTotal,
        paidAmount,
        changeAmount,
        receiptFormat: input.receiptFormat,
        receiptData,
        cashierName: input.cashierName ?? null,
        notes: input.notes ?? null,
        soldAt,
        items: {
          create: resolvedItems.map((item) => ({
            businessId: input.businessId,
            inventoryItemId: item.inventoryItemId ?? null,
            itemName: item.itemName,
            unit: item.unit ?? "PCS",
            quantity: item.quantity,
            unitPrice: item.unitPrice,
            costPrice: item.resolvedCost,
            discountAmount: 0,
            lineTotal: item.quantity * item.unitPrice,
          })),
        },
      },
      include: { items: true },
    });

    if (input.status === "COMPLETED") {
      if (input.paymentMode === "SPLIT") {
        let remainingToAllocate = paidAmount;
        for (const leg of input.splitLegs ?? []) {
          if (leg.amountPkr <= 0 || remainingToAllocate <= 0) continue;
          const applied = Math.min(leg.amountPkr, remainingToAllocate);
          remainingToAllocate -= applied;
          await appendLedgerTransaction(tx, {
            businessId: input.businessId,
            partyId: input.partyId,
            partyName,
            direction: "IN",
            source: "SALE",
            account: leg.account,
            amountPkr: applied,
            referenceCode: receiptNo,
            referenceId: sale.id,
            description: `POS Split Sale (${receiptNo})`,
            occurredAt: soldAt,
          });
        }
      } else if (paidAmount > 0) {
        const account: LedgerAccount =
          input.paymentMode === "UDHAAR" ? "CASH" : input.paymentMode;
        await appendLedgerTransaction(tx, {
          businessId: input.businessId,
          partyId: input.partyId,
          partyName,
          direction: "IN",
          source: "SALE",
          account,
          amountPkr: paidAmount,
          referenceCode: receiptNo,
          referenceId: sale.id,
          description: `POS Sale (${receiptNo})`,
          occurredAt: soldAt,
        });
      }

      if (unpaidBalance > 0 && input.partyId) {
        await applySignedPartyBalance(tx, {
          businessId: input.businessId,
          partyId: input.partyId,
          signedDelta: unpaidBalance,
          entryDirection: "RECEIVABLE",
          entryType: "DEBIT",
          amountPkr: unpaidBalance,
          referenceNo: receiptNo,
          description: `POS Credit / Udhaar (${receiptNo})`,
          entryDate: soldAt,
        });
      }

      await upsertDailyMetric(tx, input.businessId, soldAt, {
        salesCount: 1,
        grossSalesPkr: grandTotal,
        cogsPkr,
        moneyInPkr: paidAmount,
        udhaarAddedPkr: unpaidBalance,
      });
    }

    return sale;
  });
}

export async function updateCompletedPosSale(
  db: DbClient,
  input: Omit<PostPosSaleInput, "status" | "holdSaleId"> & { saleId: string }
) {
  return db.$transaction(async (tx) => {
    const existing = await tx.sale.findFirst({
      where: {
        id: input.saleId,
        businessId: input.businessId,
        status: "COMPLETED",
      },
      include: { items: true, party: true },
    });
    if (!existing) {
      throw new Error("Completed POS invoice not found in this workspace.");
    }

    // 1. Restore previous inventory stock & compute old COGS
    let oldCogsPkr = 0;
    for (const oldItem of existing.items) {
      const oldQty = Number(oldItem.quantity);
      oldCogsPkr += Number(oldItem.costPrice) * oldQty;
      if (oldItem.inventoryItemId) {
        await tx.inventoryItem.updateMany({
          where: { id: oldItem.inventoryItemId, businessId: input.businessId },
          data: { stockQty: { increment: oldQty } },
        });
      }
    }

    // 2. Resolve customer
    let partyName = "Walk-in Customer";
    if (input.partyId) {
      const party = await tx.party.findFirst({
        where: { id: input.partyId, businessId: input.businessId },
        select: { id: true, name: true },
      });
      if (!party) {
        throw new Error("Selected customer not found in this workspace.");
      }
      partyName = party.name;
    }

    // 3. Validate & deduct updated inventory stock
    let newCogsPkr = 0;
    const resolvedItems: Array<PosSaleItemInput & { resolvedCost: number }> = [];
    for (const line of input.items) {
      let resolvedCost = line.costPrice ?? 0;
      if (line.inventoryItemId) {
        const inv = await tx.inventoryItem.findFirst({
          where: { id: line.inventoryItemId, businessId: input.businessId },
        });
        if (!inv) {
          throw new Error(`Inventory item "${line.itemName}" not found.`);
        }
        const available = Number(inv.stockQty);
        if (available <= 0 || available < line.quantity) {
          throw new Error(
            available <= 0
              ? `"${inv.name}" is out of stock and cannot be sold.`
              : `Insufficient stock for "${inv.name}" (available: ${available} ${inv.unit}).`
          );
        }
        resolvedCost = Number(inv.costPrice);
        await tx.inventoryItem.update({
          where: { id: inv.id },
          data: { stockQty: { decrement: line.quantity } },
        });
      }
      newCogsPkr += resolvedCost * line.quantity;
      resolvedItems.push({ ...line, resolvedCost });
    }

    // 4. Reverse previous unpaid Khata balance (if any)
    const now = new Date();
    const oldGrandTotal = Number(existing.grandTotal);
    const oldPaidAmount = Number(existing.paidAmount);
    const oldUnpaid = Math.max(0, oldGrandTotal - oldPaidAmount);
    if (existing.partyId && oldUnpaid > 0) {
      await applySignedPartyBalance(tx, {
        businessId: input.businessId,
        partyId: existing.partyId,
        signedDelta: -oldUnpaid,
        entryDirection: "RECEIVABLE",
        entryType: "CREDIT",
        amountPkr: oldUnpaid,
        referenceNo: existing.receiptNo,
        description: `POS Edit Reversal (${existing.receiptNo})`,
        entryDate: now,
      });
    }

    // 5. Compute updated totals & payment
    const subtotal = resolvedItems.reduce(
      (sum, item) => sum + item.quantity * item.unitPrice,
      0
    );
    const discountTotal = Math.max(0, Math.min(input.discountPkr, subtotal));
    const grandTotal = Math.max(0, subtotal - discountTotal);

    let paidAmount = 0;
    let changeAmount = 0;
    let paymentMethod: PaymentMethod = "CASH";

    if (input.paymentMode === "UDHAAR") {
      if (!input.partyId) {
        throw new Error("Please select a customer for Udhaar (Khata) billing.");
      }
      paidAmount = Math.max(0, Math.min(input.cashReceivedPkr, grandTotal));
      paymentMethod = "CREDIT_KHATA";
    } else if (input.paymentMode === "SPLIT") {
      const splitSum = (input.splitLegs ?? []).reduce(
        (s, l) => s + Math.max(0, l.amountPkr),
        0
      );
      paidAmount = Math.min(splitSum, grandTotal);
      changeAmount = Math.max(0, splitSum - grandTotal);
      paymentMethod = "SPLIT";
    } else {
      paidAmount = Math.min(Math.max(0, input.cashReceivedPkr), grandTotal);
      changeAmount = Math.max(0, input.cashReceivedPkr - grandTotal);
      paymentMethod = accountToPaymentMethod(input.paymentMode);
    }

    const unpaidBalance = Math.max(0, grandTotal - paidAmount);
    if (unpaidBalance > 0 && !input.partyId) {
      throw new Error(
        "Received amount is less than bill total. Select a customer to record remaining Udhaar."
      );
    }

    const receiptData: Prisma.InputJsonValue = {
      receiptNo: existing.receiptNo,
      partyName,
      paymentMode: input.paymentMode,
      subtotal,
      discountTotal,
      grandTotal,
      paidAmount,
      changeAmount,
      unpaidBalance,
      splitLegs: (input.splitLegs ?? []).map((leg) => ({
        account: leg.account,
        amountPkr: leg.amountPkr,
      })),
      items: resolvedItems.map((i) => ({
        name: i.itemName,
        unit: i.unit ?? "PCS",
        qty: i.quantity,
        rate: i.unitPrice,
        total: i.quantity * i.unitPrice,
      })),
    };

    // 6. Replace SaleItem lines and update Sale record
    await tx.saleItem.deleteMany({
      where: { saleId: existing.id, businessId: input.businessId },
    });

    const updated = await tx.sale.update({
      where: { id: existing.id },
      data: {
        partyId: input.partyId ?? null,
        paymentMethod,
        subtotal,
        discountTotal,
        grandTotal,
        paidAmount,
        changeAmount,
        receiptFormat: input.receiptFormat,
        receiptData,
        notes: input.notes ?? null,
        items: {
          create: resolvedItems.map((item) => ({
            businessId: input.businessId,
            inventoryItemId: item.inventoryItemId ?? null,
            itemName: item.itemName,
            unit: item.unit ?? "PCS",
            quantity: item.quantity,
            unitPrice: item.unitPrice,
            costPrice: item.resolvedCost,
            discountAmount: 0,
            lineTotal: item.quantity * item.unitPrice,
          })),
        },
      },
      include: { items: true },
    });

    // 7. Apply updated Khata balance (if any)
    if (unpaidBalance > 0 && input.partyId) {
      await applySignedPartyBalance(tx, {
        businessId: input.businessId,
        partyId: input.partyId,
        signedDelta: unpaidBalance,
        entryDirection: "RECEIVABLE",
        entryType: "DEBIT",
        amountPkr: unpaidBalance,
        referenceNo: existing.receiptNo,
        description: `POS Edit Credit / Udhaar (${existing.receiptNo})`,
        entryDate: now,
      });
    }

    // 8. Reconcile paid amount delta in immutable Transaction ledger
    const paidDelta = paidAmount - oldPaidAmount;
    const primaryAccount: LedgerAccount =
      input.paymentMode === "SPLIT"
        ? (input.splitLegs?.find((l) => l.amountPkr > 0)?.account ?? "CASH")
        : input.paymentMode === "UDHAAR"
          ? "CASH"
          : input.paymentMode;

    if (paidDelta > 0) {
      await appendLedgerTransaction(tx, {
        businessId: input.businessId,
        partyId: input.partyId,
        partyName,
        direction: "IN",
        source: "SALE",
        account: primaryAccount,
        amountPkr: paidDelta,
        referenceCode: existing.receiptNo,
        referenceId: existing.id,
        description: `POS Invoice Edit Payment (${existing.receiptNo})`,
        occurredAt: now,
      });
    } else if (paidDelta < 0) {
      await appendLedgerTransaction(tx, {
        businessId: input.businessId,
        partyId: input.partyId,
        partyName,
        direction: "OUT",
        source: "ADJUSTMENT",
        account: primaryAccount,
        amountPkr: Math.abs(paidDelta),
        referenceCode: existing.receiptNo,
        referenceId: existing.id,
        description: `POS Invoice Edit Refund (${existing.receiptNo})`,
        occurredAt: now,
      });
    }

    // 9. Update DailyBusinessMetric rollup
    await upsertDailyMetric(tx, input.businessId, existing.soldAt, {
      grossSalesPkr: grandTotal - oldGrandTotal,
      cogsPkr: newCogsPkr - oldCogsPkr,
      moneyInPkr: paidDelta,
      udhaarAddedPkr: unpaidBalance - oldUnpaid,
    });

    return updated;
  });
}

// ============================================================================
// 2. INVOICES & INVOICE PAYMENTS
// ============================================================================

export interface InvoiceLineInput {
  inventoryItemId?: string | null;
  propertyUnitId?: string | null;
  description: string;
  quantity: number;
  unitPrice: number;
}

export async function postInvoice(
  db: DbClient,
  input: {
    businessId: string;
    partyId: string;
    invoiceType: InvoiceType;
    dueDate?: Date | null;
    discountPkr: number;
    paidNowPkr: number;
    account: LedgerAccount;
    notes?: string;
    items: InvoiceLineInput[];
  }
) {
  return db.$transaction(async (tx) => {
    const party = await tx.party.findFirst({
      where: { id: input.partyId, businessId: input.businessId },
    });
    if (!party) {
      throw new Error("Client / Party not found in this workspace.");
    }

    const subtotal = input.items.reduce(
      (sum, item) => sum + item.quantity * item.unitPrice,
      0
    );
    const discountTotal = Math.max(0, Math.min(input.discountPkr, subtotal));
    const grandTotal = Math.max(0, subtotal - discountTotal);
    const paidAmount = Math.max(0, Math.min(input.paidNowPkr, grandTotal));
    const balanceDue = Math.max(0, grandTotal - paidAmount);

    let cogsPkr = 0;
    for (const line of input.items) {
      if (line.inventoryItemId) {
        const inv = await tx.inventoryItem.findFirst({
          where: { id: line.inventoryItemId, businessId: input.businessId },
        });
        if (inv) {
          const available = Number(inv.stockQty);
          if (available <= 0 || available < line.quantity) {
            throw new Error(
              available <= 0
                ? `"${inv.name}" is out of stock and cannot be added to an invoice.`
                : `Insufficient stock for "${inv.name}" (available: ${available} ${inv.unit}).`
            );
          }
          cogsPkr += Number(inv.costPrice) * line.quantity;
          await tx.inventoryItem.update({
            where: { id: inv.id },
            data: { stockQty: { decrement: line.quantity } },
          });
        }
      }
    }

    const invoiceNo = generateDocCode("INV");
    const issueDate = new Date();
    const status =
      balanceDue === 0 ? "PAID" : paidAmount > 0 ? "PARTIAL" : "ISSUED";

    const invoice = await tx.invoice.create({
      data: {
        businessId: input.businessId,
        partyId: party.id,
        invoiceNo,
        invoiceType: input.invoiceType,
        status,
        issueDate,
        dueDate: input.dueDate ?? null,
        subtotal,
        discountTotal,
        taxTotal: 0,
        grandTotal,
        paidAmount,
        balanceDue,
        notes: input.notes ?? null,
        items: {
          create: input.items.map((item) => ({
            businessId: input.businessId,
            inventoryItemId: item.inventoryItemId ?? null,
            propertyUnitId: item.propertyUnitId ?? null,
            description: item.description,
            quantity: item.quantity,
            unitPrice: item.unitPrice,
            taxAmount: 0,
            lineTotal: item.quantity * item.unitPrice,
          })),
        },
      },
      include: { items: true, party: true },
    });

    // If Real Estate invoice references a PropertyUnit, sync party/status cleanly when vacant/unassigned
    for (const item of input.items) {
      if (!item.propertyUnitId) continue;
      const unit = await tx.propertyUnit.findFirst({
        where: { id: item.propertyUnitId, businessId: input.businessId },
      });
      if (!unit) continue;

      const nextStatus =
        unit.occupancyStatus === "VACANT"
          ? input.invoiceType === "RENT"
            ? "RENTED"
            : input.invoiceType === "INSTALLMENT"
              ? "SOLD_INSTALLMENT"
              : input.invoiceType === "SALE"
                ? balanceDue === 0
                  ? "SOLD_FULL"
                  : "SOLD_INSTALLMENT"
                : unit.occupancyStatus
          : unit.occupancyStatus;

      await tx.propertyUnit.update({
        where: { id: unit.id },
        data: {
          tenantPartyId: unit.tenantPartyId ?? party.id,
          occupancyStatus: nextStatus,
        },
      });
    }

    if (paidAmount > 0) {
      await appendLedgerTransaction(tx, {
        businessId: input.businessId,
        partyId: party.id,
        partyName: party.name,
        direction: "IN",
        source: "INVOICE_PAYMENT",
        account: input.account,
        amountPkr: paidAmount,
        referenceCode: invoiceNo,
        referenceId: invoice.id,
        description: `Invoice Payment (${invoiceNo})`,
        occurredAt: issueDate,
      });
    }

    if (balanceDue > 0) {
      await applySignedPartyBalance(tx, {
        businessId: input.businessId,
        partyId: party.id,
        signedDelta: balanceDue,
        entryDirection: "RECEIVABLE",
        entryType: "DEBIT",
        amountPkr: balanceDue,
        referenceNo: invoiceNo,
        description: `Invoice Due (${invoiceNo})`,
        entryDate: issueDate,
      });
    }

    await upsertDailyMetric(tx, input.businessId, issueDate, {
      salesCount: 1,
      grossSalesPkr: grandTotal,
      cogsPkr,
      moneyInPkr: paidAmount,
      udhaarAddedPkr: balanceDue,
    });

    return invoice;
  });
}

export async function recordInvoicePayment(
  db: DbClient,
  input: {
    businessId: string;
    invoiceId: string;
    amountPkr: number;
    account: LedgerAccount;
    notes?: string;
  }
) {
  return db.$transaction(async (tx) => {
    const invoice = await tx.invoice.findFirst({
      where: { id: input.invoiceId, businessId: input.businessId },
      include: { party: true },
    });
    if (!invoice) {
      throw new Error("Invoice not found in this workspace.");
    }

    const currentDue = Number(invoice.balanceDue);
    if (currentDue <= 0) {
      throw new Error("Invoice is already fully paid.");
    }

    const applied = Math.max(0, Math.min(input.amountPkr, currentDue));
    if (applied <= 0) {
      throw new Error("Payment amount must be greater than zero.");
    }

    const nextPaid = Number(invoice.paidAmount) + applied;
    const nextDue = Math.max(0, currentDue - applied);
    const nextStatus = nextDue === 0 ? "PAID" : "PARTIAL";
    const paidAt = new Date();

    const updated = await tx.invoice.update({
      where: { id: invoice.id },
      data: {
        paidAmount: nextPaid,
        balanceDue: nextDue,
        status: nextStatus,
      },
    });

    await appendLedgerTransaction(tx, {
      businessId: input.businessId,
      partyId: invoice.partyId,
      partyName: invoice.party?.name ?? "Invoice Client",
      direction: "IN",
      source: "INVOICE_PAYMENT",
      account: input.account,
      amountPkr: applied,
      referenceCode: invoice.invoiceNo,
      referenceId: invoice.id,
      description: input.notes ?? `Payment against ${invoice.invoiceNo}`,
      occurredAt: paidAt,
    });

    if (invoice.partyId) {
      await applySignedPartyBalance(tx, {
        businessId: input.businessId,
        partyId: invoice.partyId,
        signedDelta: -applied,
        entryDirection: "RECEIVABLE",
        entryType: "SETTLEMENT",
        amountPkr: applied,
        referenceNo: invoice.invoiceNo,
        description: `Invoice Payment (${invoice.invoiceNo})`,
        entryDate: paidAt,
      });
    }

    await upsertDailyMetric(tx, input.businessId, paidAt, {
      moneyInPkr: applied,
      udhaarCollectedPkr: applied,
    });

    return updated;
  });
}

export async function deleteInvoice(
  db: DbClient,
  input: {
    businessId: string;
    invoiceId: string;
  }
) {
  return db.$transaction(async (tx) => {
    const invoice = await tx.invoice.findFirst({
      where: { id: input.invoiceId, businessId: input.businessId },
      include: { items: true, party: true },
    });
    if (!invoice) {
      throw new Error("Invoice not found in this workspace.");
    }

    let cogsPkr = 0;
    for (const item of invoice.items) {
      if (item.inventoryItemId) {
        const inv = await tx.inventoryItem.findFirst({
          where: { id: item.inventoryItemId, businessId: input.businessId },
        });
        if (inv) {
          const qty = Number(item.quantity);
          cogsPkr += Number(inv.costPrice) * qty;
          await tx.inventoryItem.update({
            where: { id: inv.id },
            data: { stockQty: { increment: qty } },
          });
        }
      }
    }

    const balanceDue = Number(invoice.balanceDue);
    const paidAmount = Number(invoice.paidAmount);
    const grandTotal = Number(invoice.grandTotal);
    const now = new Date();

    if (invoice.partyId && balanceDue > 0) {
      await applySignedPartyBalance(tx, {
        businessId: input.businessId,
        partyId: invoice.partyId,
        signedDelta: -balanceDue,
        entryDirection: "RECEIVABLE",
        entryType: "CREDIT",
        amountPkr: balanceDue,
        referenceNo: invoice.invoiceNo,
        description: `Invoice Deleted (${invoice.invoiceNo})`,
        entryDate: now,
      });
    }

    if (paidAmount > 0) {
      await appendLedgerTransaction(tx, {
        businessId: input.businessId,
        partyId: invoice.partyId,
        partyName: invoice.party?.name ?? "Invoice Client",
        direction: "OUT",
        source: "ADJUSTMENT",
        account: "CASH",
        amountPkr: paidAmount,
        referenceCode: generateDocCode("INV-DEL"),
        referenceId: invoice.id,
        description: `Invoice Deleted Reversal (${invoice.invoiceNo})`,
        occurredAt: now,
      });
    }

    await upsertDailyMetric(tx, input.businessId, invoice.issueDate, {
      salesCount: -1,
      grossSalesPkr: -grandTotal,
      cogsPkr: -cogsPkr,
      moneyInPkr: -paidAmount,
      udhaarAddedPkr: -balanceDue,
    });

    await tx.invoice.delete({
      where: { id: invoice.id },
    });

    return { id: invoice.id, invoiceNo: invoice.invoiceNo };
  });
}

// ============================================================================
// 3. PURCHASES & VENDOR PAYABLES
// ============================================================================

export interface PurchaseLineInput {
  inventoryItemId?: string | null;
  itemName: string;
  unit?: string;
  category?: string;
  quantity: number;
  unitCost: number;
  salePrice?: number;
}

async function resolveAndIncrementPurchaseItems(
  tx: TxClient,
  businessId: string,
  items: PurchaseLineInput[]
) {
  const resolved: Array<{
    inventoryItemId: string;
    itemName: string;
    quantity: number;
    unitCost: number;
  }> = [];

  for (const line of items) {
    let inv = line.inventoryItemId
      ? await tx.inventoryItem.findFirst({
          where: { id: line.inventoryItemId, businessId },
        })
      : await tx.inventoryItem.findFirst({
          where: {
            businessId,
            isActive: true,
            name: { equals: line.itemName.trim(), mode: "insensitive" },
          },
        });

    if (inv) {
      inv = await tx.inventoryItem.update({
        where: { id: inv.id },
        data: {
          stockQty: { increment: line.quantity },
          costPrice: line.unitCost,
          ...(line.salePrice !== undefined && line.salePrice > 0
            ? { salePrice: line.salePrice }
            : {}),
        },
      });
    } else {
      inv = await tx.inventoryItem.create({
        data: {
          businessId,
          name: line.itemName.trim(),
          category: line.category?.trim() || "Purchased",
          unit: line.unit?.trim() || "PCS",
          costPrice: line.unitCost,
          salePrice:
            line.salePrice !== undefined && line.salePrice > 0
              ? line.salePrice
              : line.unitCost,
          stockQty: line.quantity,
          reorderLevel: 5,
          isActive: true,
        },
      });
    }

    resolved.push({
      inventoryItemId: inv.id,
      itemName: inv.name,
      quantity: line.quantity,
      unitCost: line.unitCost,
    });
  }

  return resolved;
}

export async function postPurchase(
  db: DbClient,
  input: {
    businessId: string;
    partyId: string;
    paidNowPkr: number;
    account: LedgerAccount;
    notes?: string;
    items: PurchaseLineInput[];
  }
) {
  return db.$transaction(async (tx) => {
    const party = await tx.party.findFirst({
      where: { id: input.partyId, businessId: input.businessId },
    });
    if (!party) {
      throw new Error("Vendor not found in this workspace.");
    }

    const subtotal = input.items.reduce(
      (sum, item) => sum + item.quantity * item.unitCost,
      0
    );
    const grandTotal = subtotal;
    const paidAmount = Math.max(0, Math.min(input.paidNowPkr, grandTotal));
    const unpaidPayable = Math.max(0, grandTotal - paidAmount);

    const resolvedLines = await resolveAndIncrementPurchaseItems(
      tx,
      input.businessId,
      input.items
    );

    const billNo = generateDocCode("PUR");
    const purchasedAt = new Date();

    const purchase = await tx.purchase.create({
      data: {
        businessId: input.businessId,
        partyId: party.id,
        billNo,
        status: unpaidPayable > 0 ? "PARTIAL" : "RECEIVED",
        subtotal,
        taxTotal: 0,
        grandTotal,
        paidAmount,
        purchasedAt,
        notes: input.notes ?? null,
        items: {
          create: resolvedLines.map((item) => ({
            businessId: input.businessId,
            inventoryItemId: item.inventoryItemId,
            itemName: item.itemName,
            quantity: item.quantity,
            unitCost: item.unitCost,
            lineTotal: item.quantity * item.unitCost,
          })),
        },
      },
      include: { items: true, party: true },
    });

    if (paidAmount > 0) {
      await appendLedgerTransaction(tx, {
        businessId: input.businessId,
        partyId: party.id,
        partyName: party.name,
        direction: "OUT",
        source: "PURCHASE",
        account: input.account,
        amountPkr: paidAmount,
        referenceCode: billNo,
        referenceId: purchase.id,
        description: `Purchase Bill (${billNo})`,
        occurredAt: purchasedAt,
      });
    }

    if (unpaidPayable > 0) {
      await applySignedPartyBalance(tx, {
        businessId: input.businessId,
        partyId: party.id,
        signedDelta: -unpaidPayable,
        entryDirection: "PAYABLE",
        entryType: "CREDIT",
        amountPkr: unpaidPayable,
        referenceNo: billNo,
        description: `Vendor Credit (${billNo})`,
        entryDate: purchasedAt,
      });
    }

    await upsertDailyMetric(tx, input.businessId, purchasedAt, {
      purchasesPkr: grandTotal,
      moneyOutPkr: paidAmount,
    });

    return purchase;
  });
}

export async function updatePurchase(
  db: DbClient,
  input: {
    businessId: string;
    purchaseId: string;
    partyId: string;
    paidNowPkr: number;
    account: LedgerAccount;
    notes?: string;
    items: PurchaseLineInput[];
  }
) {
  return db.$transaction(async (tx) => {
    const existing = await tx.purchase.findFirst({
      where: { id: input.purchaseId, businessId: input.businessId },
      include: { items: true, party: true },
    });
    if (!existing) {
      throw new Error("Purchase bill not found in this workspace.");
    }

    const party = await tx.party.findFirst({
      where: { id: input.partyId, businessId: input.businessId },
    });
    if (!party) {
      throw new Error("Vendor not found in this workspace.");
    }

    // 1. Reverse previous stock increments
    for (const oldItem of existing.items) {
      if (oldItem.inventoryItemId) {
        const inv = await tx.inventoryItem.findFirst({
          where: { id: oldItem.inventoryItemId, businessId: input.businessId },
        });
        if (inv) {
          const nextQty = Math.max(0, Number(inv.stockQty) - Number(oldItem.quantity));
          await tx.inventoryItem.update({
            where: { id: inv.id },
            data: { stockQty: nextQty },
          });
        }
      }
    }

    // 2. Reverse previous vendor credit if any
    const oldGrandTotal = Number(existing.grandTotal);
    const oldPaidAmount = Number(existing.paidAmount);
    const oldUnpaidPayable = Math.max(0, oldGrandTotal - oldPaidAmount);
    const now = new Date();

    if (oldUnpaidPayable > 0 && existing.partyId) {
      await applySignedPartyBalance(tx, {
        businessId: input.businessId,
        partyId: existing.partyId,
        signedDelta: oldUnpaidPayable,
        entryDirection: "PAYABLE",
        entryType: "SETTLEMENT",
        amountPkr: oldUnpaidPayable,
        referenceNo: existing.billNo,
        description: `Purchase Edit Reversal (${existing.billNo})`,
        entryDate: now,
      });
    }

    // 3. Apply new items & increment/create inventory
    const resolvedLines = await resolveAndIncrementPurchaseItems(
      tx,
      input.businessId,
      input.items
    );

    const newSubtotal = resolvedLines.reduce(
      (sum, item) => sum + item.quantity * item.unitCost,
      0
    );
    const newGrandTotal = newSubtotal;
    const newPaidAmount = Math.max(0, Math.min(input.paidNowPkr, newGrandTotal));
    const newUnpaidPayable = Math.max(0, newGrandTotal - newPaidAmount);

    await tx.purchaseItem.deleteMany({
      where: { purchaseId: existing.id, businessId: input.businessId },
    });

    const updated = await tx.purchase.update({
      where: { id: existing.id },
      data: {
        partyId: party.id,
        status: newUnpaidPayable > 0 ? "PARTIAL" : "RECEIVED",
        subtotal: newSubtotal,
        grandTotal: newGrandTotal,
        paidAmount: newPaidAmount,
        notes: input.notes ?? null,
        items: {
          create: resolvedLines.map((item) => ({
            businessId: input.businessId,
            inventoryItemId: item.inventoryItemId,
            itemName: item.itemName,
            quantity: item.quantity,
            unitCost: item.unitCost,
            lineTotal: item.quantity * item.unitCost,
          })),
        },
      },
      include: { items: true, party: true },
    });

    // 4. Apply new vendor credit
    if (newUnpaidPayable > 0) {
      await applySignedPartyBalance(tx, {
        businessId: input.businessId,
        partyId: party.id,
        signedDelta: -newUnpaidPayable,
        entryDirection: "PAYABLE",
        entryType: "CREDIT",
        amountPkr: newUnpaidPayable,
        referenceNo: existing.billNo,
        description: `Updated Vendor Credit (${existing.billNo})`,
        entryDate: now,
      });
    }

    // 5. Reconcile net paid delta into immutable Transaction ledger
    const paidDelta = newPaidAmount - oldPaidAmount;
    if (paidDelta > 0) {
      await appendLedgerTransaction(tx, {
        businessId: input.businessId,
        partyId: party.id,
        partyName: party.name,
        direction: "OUT",
        source: "PURCHASE",
        account: input.account,
        amountPkr: paidDelta,
        referenceCode: existing.billNo,
        referenceId: existing.id,
        description: `Purchase Update Payment (${existing.billNo})`,
        occurredAt: now,
      });
    } else if (paidDelta < 0) {
      await appendLedgerTransaction(tx, {
        businessId: input.businessId,
        partyId: party.id,
        partyName: party.name,
        direction: "IN",
        source: "ADJUSTMENT",
        account: input.account,
        amountPkr: Math.abs(paidDelta),
        referenceCode: existing.billNo,
        referenceId: existing.id,
        description: `Purchase Update Adjustment (${existing.billNo})`,
        occurredAt: now,
      });
    }

    // 6. Adjust DailyBusinessMetric rollup
    await upsertDailyMetric(tx, input.businessId, existing.purchasedAt, {
      purchasesPkr: newGrandTotal - oldGrandTotal,
      moneyOutPkr: paidDelta,
    });

    return updated;
  });
}

export async function deletePurchase(
  db: DbClient,
  input: {
    businessId: string;
    purchaseId: string;
  }
) {
  return db.$transaction(async (tx) => {
    const existing = await tx.purchase.findFirst({
      where: { id: input.purchaseId, businessId: input.businessId },
      include: { items: true, party: true },
    });
    if (!existing) {
      throw new Error("Purchase bill not found in this workspace.");
    }

    // 1. Reverse stock increments
    for (const oldItem of existing.items) {
      if (oldItem.inventoryItemId) {
        const inv = await tx.inventoryItem.findFirst({
          where: { id: oldItem.inventoryItemId, businessId: input.businessId },
        });
        if (inv) {
          const nextQty = Math.max(
            0,
            Number(inv.stockQty) - Number(oldItem.quantity)
          );
          await tx.inventoryItem.update({
            where: { id: inv.id },
            data: { stockQty: nextQty },
          });
        }
      }
    }

    const oldGrandTotal = Number(existing.grandTotal);
    const oldPaidAmount = Number(existing.paidAmount);
    const oldUnpaidPayable = Math.max(0, oldGrandTotal - oldPaidAmount);
    const now = new Date();

    // 2. Reverse unpaid vendor payable credit
    if (oldUnpaidPayable > 0 && existing.partyId) {
      await applySignedPartyBalance(tx, {
        businessId: input.businessId,
        partyId: existing.partyId,
        signedDelta: oldUnpaidPayable,
        entryDirection: "PAYABLE",
        entryType: "SETTLEMENT",
        amountPkr: oldUnpaidPayable,
        referenceNo: existing.billNo,
        description: `Purchase Deleted (${existing.billNo})`,
        entryDate: now,
      });
    }

    // 3. Reconcile paid amount in immutable Transaction ledger
    if (oldPaidAmount > 0) {
      await appendLedgerTransaction(tx, {
        businessId: input.businessId,
        partyId: existing.partyId,
        partyName: existing.party?.name ?? "Vendor",
        direction: "IN",
        source: "ADJUSTMENT",
        account: "CASH",
        amountPkr: oldPaidAmount,
        referenceCode: generateDocCode("PUR-DEL"),
        referenceId: existing.id,
        description: `Purchase Deleted Reversal (${existing.billNo})`,
        occurredAt: now,
      });
    }

    // 4. Update DailyBusinessMetric rollup
    await upsertDailyMetric(tx, input.businessId, existing.purchasedAt, {
      purchasesPkr: -oldGrandTotal,
      moneyOutPkr: -oldPaidAmount,
    });

    // 5. Delete any property unit created by this purchase (Real Estate)
    await tx.propertyUnit.deleteMany({
      where: { businessId: input.businessId, purchaseId: existing.id },
    });

    // 6. Delete Purchase (PurchaseItem cascades)
    await tx.purchase.delete({
      where: { id: existing.id },
    });

    return { id: existing.id, billNo: existing.billNo };
  });
}

export interface PropertyPurchaseInput {
  businessId: string;
  partyId: string;
  projectName: string;
  unitCode: string;
  unitType: PropertyUnitType;
  areaSize?: string;
  purchasePricePkr: number;
  expectedSalePricePkr?: number | null;
  expectedMonthlyRentPkr?: number | null;
  paidNowPkr: number;
  account: LedgerAccount;
  notes?: string;
}

export async function postPropertyPurchase(
  db: DbClient,
  input: PropertyPurchaseInput
) {
  return db.$transaction(async (tx) => {
    const seller = await tx.party.findFirst({
      where: { id: input.partyId, businessId: input.businessId },
    });
    if (!seller) {
      throw new Error("Seller account not found in this workspace.");
    }

    const grandTotal = Math.max(0, input.purchasePricePkr);
    const paidAmount = Math.max(0, Math.min(input.paidNowPkr, grandTotal));
    const unpaidPayable = Math.max(0, grandTotal - paidAmount);
    const billNo = generateDocCode("PUR");
    const purchasedAt = new Date();
    const label = `${input.projectName} — ${input.unitCode} (${input.unitType})`;

    const purchase = await tx.purchase.create({
      data: {
        businessId: input.businessId,
        partyId: seller.id,
        billNo,
        status: unpaidPayable > 0 ? "PARTIAL" : "RECEIVED",
        subtotal: grandTotal,
        taxTotal: 0,
        grandTotal,
        paidAmount,
        purchasedAt,
        notes: input.notes ?? null,
        items: {
          create: [
            {
              businessId: input.businessId,
              itemName: label,
              quantity: 1,
              unitCost: grandTotal,
              lineTotal: grandTotal,
            },
          ],
        },
      },
      include: { items: true, party: true },
    });

    await tx.propertyUnit.create({
      data: {
        businessId: input.businessId,
        projectName: input.projectName,
        unitCode: input.unitCode,
        unitType: input.unitType,
        areaSize: input.areaSize?.trim() || null,
        salePrice: input.expectedSalePricePkr ?? grandTotal,
        monthlyRent: input.expectedMonthlyRentPkr ?? null,
        sellerPartyId: seller.id,
        purchaseId: purchase.id,
        occupancyStatus: "VACANT",
      },
    });

    if (paidAmount > 0) {
      await appendLedgerTransaction(tx, {
        businessId: input.businessId,
        partyId: seller.id,
        partyName: seller.name,
        direction: "OUT",
        source: "PURCHASE",
        account: input.account,
        amountPkr: paidAmount,
        referenceCode: billNo,
        referenceId: purchase.id,
        description: `Property Purchase (${label} • ${billNo})`,
        occurredAt: purchasedAt,
      });
    }

    if (unpaidPayable > 0) {
      await applySignedPartyBalance(tx, {
        businessId: input.businessId,
        partyId: seller.id,
        signedDelta: -unpaidPayable,
        entryDirection: "PAYABLE",
        entryType: "CREDIT",
        amountPkr: unpaidPayable,
        referenceNo: billNo,
        description: `Seller Payable (${label} • ${billNo})`,
        entryDate: purchasedAt,
      });
    }

    await upsertDailyMetric(tx, input.businessId, purchasedAt, {
      purchasesPkr: grandTotal,
      moneyOutPkr: paidAmount,
    });

    return purchase;
  });
}

export async function updatePropertyPurchase(
  db: DbClient,
  input: PropertyPurchaseInput & { purchaseId: string }
) {
  return db.$transaction(async (tx) => {
    const existing = await tx.purchase.findFirst({
      where: { id: input.purchaseId, businessId: input.businessId },
      include: { items: true, party: true },
    });
    if (!existing) {
      throw new Error("Property purchase not found in this workspace.");
    }

    const seller = await tx.party.findFirst({
      where: { id: input.partyId, businessId: input.businessId },
    });
    if (!seller) {
      throw new Error("Seller account not found in this workspace.");
    }

    const oldGrandTotal = Number(existing.grandTotal);
    const oldPaidAmount = Number(existing.paidAmount);
    const oldUnpaidPayable = Math.max(0, oldGrandTotal - oldPaidAmount);
    const now = new Date();

    if (oldUnpaidPayable > 0 && existing.partyId) {
      await applySignedPartyBalance(tx, {
        businessId: input.businessId,
        partyId: existing.partyId,
        signedDelta: oldUnpaidPayable,
        entryDirection: "PAYABLE",
        entryType: "SETTLEMENT",
        amountPkr: oldUnpaidPayable,
        referenceNo: existing.billNo,
        description: `Property Purchase Edit Reversal (${existing.billNo})`,
        entryDate: now,
      });
    }

    const newGrandTotal = Math.max(0, input.purchasePricePkr);
    const newPaidAmount = Math.max(0, Math.min(input.paidNowPkr, newGrandTotal));
    const newUnpaidPayable = Math.max(0, newGrandTotal - newPaidAmount);
    const label = `${input.projectName} — ${input.unitCode} (${input.unitType})`;

    await tx.purchaseItem.deleteMany({
      where: { purchaseId: existing.id, businessId: input.businessId },
    });

    const updated = await tx.purchase.update({
      where: { id: existing.id },
      data: {
        partyId: seller.id,
        status: newUnpaidPayable > 0 ? "PARTIAL" : "RECEIVED",
        subtotal: newGrandTotal,
        grandTotal: newGrandTotal,
        paidAmount: newPaidAmount,
        notes: input.notes ?? null,
        items: {
          create: [
            {
              businessId: input.businessId,
              itemName: label,
              quantity: 1,
              unitCost: newGrandTotal,
              lineTotal: newGrandTotal,
            },
          ],
        },
      },
      include: { items: true, party: true },
    });

    await tx.propertyUnit.updateMany({
      where: { businessId: input.businessId, purchaseId: existing.id },
      data: {
        projectName: input.projectName,
        unitCode: input.unitCode,
        unitType: input.unitType,
        areaSize: input.areaSize?.trim() || null,
        salePrice: input.expectedSalePricePkr ?? newGrandTotal,
        monthlyRent: input.expectedMonthlyRentPkr ?? null,
        sellerPartyId: seller.id,
      },
    });

    if (newUnpaidPayable > 0) {
      await applySignedPartyBalance(tx, {
        businessId: input.businessId,
        partyId: seller.id,
        signedDelta: -newUnpaidPayable,
        entryDirection: "PAYABLE",
        entryType: "CREDIT",
        amountPkr: newUnpaidPayable,
        referenceNo: existing.billNo,
        description: `Updated Seller Payable (${label} • ${existing.billNo})`,
        entryDate: now,
      });
    }

    const paidDelta = newPaidAmount - oldPaidAmount;
    if (paidDelta > 0) {
      await appendLedgerTransaction(tx, {
        businessId: input.businessId,
        partyId: seller.id,
        partyName: seller.name,
        direction: "OUT",
        source: "PURCHASE",
        account: input.account,
        amountPkr: paidDelta,
        referenceCode: existing.billNo,
        referenceId: existing.id,
        description: `Property Purchase Update Payment (${existing.billNo})`,
        occurredAt: now,
      });
    } else if (paidDelta < 0) {
      await appendLedgerTransaction(tx, {
        businessId: input.businessId,
        partyId: seller.id,
        partyName: seller.name,
        direction: "IN",
        source: "ADJUSTMENT",
        account: input.account,
        amountPkr: Math.abs(paidDelta),
        referenceCode: existing.billNo,
        referenceId: existing.id,
        description: `Property Purchase Update Adjustment (${existing.billNo})`,
        occurredAt: now,
      });
    }

    await upsertDailyMetric(tx, input.businessId, existing.purchasedAt, {
      purchasesPkr: newGrandTotal - oldGrandTotal,
      moneyOutPkr: paidDelta,
    });

    return updated;
  });
}

export async function recordPurchasePayment(
  db: DbClient,
  input: {
    businessId: string;
    purchaseId: string;
    amountPkr: number;
    account: LedgerAccount;
    notes?: string;
  }
) {
  return db.$transaction(async (tx) => {
    const purchase = await tx.purchase.findFirst({
      where: { id: input.purchaseId, businessId: input.businessId },
      include: { party: true },
    });
    if (!purchase) {
      throw new Error("Purchase bill not found in this workspace.");
    }

    const currentDue = Math.max(
      0,
      Number(purchase.grandTotal) - Number(purchase.paidAmount)
    );
    if (currentDue <= 0) {
      throw new Error("Purchase bill is already fully paid.");
    }

    const applied = Math.max(0, Math.min(input.amountPkr, currentDue));
    if (applied <= 0) {
      throw new Error("Payment amount must be greater than zero.");
    }

    const nextPaid = Number(purchase.paidAmount) + applied;
    const nextDue = Math.max(0, currentDue - applied);
    const paidAt = new Date();

    const updated = await tx.purchase.update({
      where: { id: purchase.id },
      data: {
        paidAmount: nextPaid,
        status: nextDue === 0 ? "RECEIVED" : "PARTIAL",
      },
    });

    await appendLedgerTransaction(tx, {
      businessId: input.businessId,
      partyId: purchase.partyId,
      partyName: purchase.party?.name ?? "Vendor",
      direction: "OUT",
      source: "PURCHASE",
      account: input.account,
      amountPkr: applied,
      referenceCode: purchase.billNo,
      referenceId: purchase.id,
      description: input.notes ?? `Vendor payment against ${purchase.billNo}`,
      occurredAt: paidAt,
    });

    if (purchase.partyId) {
      await applySignedPartyBalance(tx, {
        businessId: input.businessId,
        partyId: purchase.partyId,
        signedDelta: applied,
        entryDirection: "PAYABLE",
        entryType: "SETTLEMENT",
        amountPkr: applied,
        referenceNo: purchase.billNo,
        description: `Purchase Payment (${purchase.billNo})`,
        entryDate: paidAt,
      });
    }

    await upsertDailyMetric(tx, input.businessId, paidAt, {
      moneyOutPkr: applied,
    });

    return updated;
  });
}

// ============================================================================
// 4. KHATA ENTRIES & SETTLEMENTS
// ============================================================================

export async function postKhataOperation(
  db: DbClient,
  input: {
    businessId: string;
    partyId: string;
    action: "ADD_RECEIVABLE" | "ADD_PAYABLE" | "COLLECT_PAYMENT" | "PAY_VENDOR";
    amountPkr: number;
    account: LedgerAccount;
    description?: string;
  }
) {
  return db.$transaction(async (tx) => {
    const party = await tx.party.findFirst({
      where: { id: input.partyId, businessId: input.businessId },
    });
    if (!party) {
      throw new Error("Party not found in this workspace.");
    }

    const now = new Date();
    const refNo = generateDocCode("KHT");

    if (input.action === "ADD_RECEIVABLE") {
      const res = await applySignedPartyBalance(tx, {
        businessId: input.businessId,
        partyId: party.id,
        signedDelta: input.amountPkr,
        entryDirection: "RECEIVABLE",
        entryType: "DEBIT",
        amountPkr: input.amountPkr,
        referenceNo: refNo,
        description: input.description ?? "Manual Udhaar Entry",
        entryDate: now,
      });
      await upsertDailyMetric(tx, input.businessId, now, {
        udhaarAddedPkr: input.amountPkr,
      });
      return res;
    }

    if (input.action === "ADD_PAYABLE") {
      return applySignedPartyBalance(tx, {
        businessId: input.businessId,
        partyId: party.id,
        signedDelta: -input.amountPkr,
        entryDirection: "PAYABLE",
        entryType: "CREDIT",
        amountPkr: input.amountPkr,
        referenceNo: refNo,
        description: input.description ?? "Manual Vendor Payable",
        entryDate: now,
      });
    }

    if (input.action === "COLLECT_PAYMENT") {
      const res = await applySignedPartyBalance(tx, {
        businessId: input.businessId,
        partyId: party.id,
        signedDelta: -input.amountPkr,
        entryDirection: "RECEIVABLE",
        entryType: "SETTLEMENT",
        amountPkr: input.amountPkr,
        referenceNo: refNo,
        description: input.description ?? "Udhaar Payment Collected",
        entryDate: now,
      });

      await appendLedgerTransaction(tx, {
        businessId: input.businessId,
        partyId: party.id,
        partyName: party.name,
        direction: "IN",
        source: "KHATA_RECOVERY",
        account: input.account,
        amountPkr: input.amountPkr,
        referenceCode: refNo,
        referenceId: res.entry.id,
        description: input.description ?? `Khata recovery from ${party.name}`,
        occurredAt: now,
      });

      await upsertDailyMetric(tx, input.businessId, now, {
        moneyInPkr: input.amountPkr,
        udhaarCollectedPkr: input.amountPkr,
      });

      return res;
    }

    // PAY_VENDOR
    const res = await applySignedPartyBalance(tx, {
      businessId: input.businessId,
      partyId: party.id,
      signedDelta: input.amountPkr,
      entryDirection: "PAYABLE",
      entryType: "SETTLEMENT",
      amountPkr: input.amountPkr,
      referenceNo: refNo,
      description: input.description ?? "Vendor Payment Sent",
      entryDate: now,
    });

    await appendLedgerTransaction(tx, {
      businessId: input.businessId,
      partyId: party.id,
      partyName: party.name,
      direction: "OUT",
      source: "KHATA",
      account: input.account,
      amountPkr: input.amountPkr,
      referenceCode: refNo,
      referenceId: res.entry.id,
      description: input.description ?? `Vendor payment to ${party.name}`,
      occurredAt: now,
    });

    await upsertDailyMetric(tx, input.businessId, now, {
      moneyOutPkr: input.amountPkr,
    });

    return res;
  });
}

// ============================================================================
// 5. EXPENSES
// ============================================================================

export async function postExpense(
  db: DbClient,
  input: {
    businessId: string;
    category: string;
    title?: string;
    amountPkr: number;
    account: LedgerAccount;
    notes?: string;
    expenseDate?: Date;
  }
) {
  return db.$transaction(async (tx) => {
    const expenseDate = input.expenseDate ?? new Date();
    const refNo = generateDocCode("EXP");
    const cleanTitle = (input.title ?? "").trim();

    const expense = await tx.expense.create({
      data: {
        businessId: input.businessId,
        category: input.category,
        title: cleanTitle,
        amount: input.amountPkr,
        paymentMethod: accountToPaymentMethod(input.account),
        expenseDate,
        notes: input.notes ?? null,
      },
    });

    await appendLedgerTransaction(tx, {
      businessId: input.businessId,
      partyName: input.category,
      direction: "OUT",
      source: "EXPENSE",
      account: input.account,
      amountPkr: input.amountPkr,
      referenceCode: refNo,
      referenceId: expense.id,
      description: cleanTitle
        ? `${input.category}: ${cleanTitle}`
        : input.category,
      occurredAt: expenseDate,
    });

    await upsertDailyMetric(tx, input.businessId, expenseDate, {
      expensesPkr: input.amountPkr,
      moneyOutPkr: input.amountPkr,
    });

    return expense;
  });
}

export async function updateExpense(
  db: DbClient,
  input: {
    businessId: string;
    expenseId: string;
    category: string;
    title?: string;
    amountPkr: number;
    account: LedgerAccount;
  }
) {
  return db.$transaction(async (tx) => {
    const existing = await tx.expense.findFirst({
      where: { id: input.expenseId, businessId: input.businessId },
    });
    if (!existing) {
      throw new Error("Expense not found in this workspace.");
    }

    const oldAmount = Number(existing.amount);
    const delta = input.amountPkr - oldAmount;
    const now = new Date();
    const cleanTitle = (input.title ?? "").trim();

    const updated = await tx.expense.update({
      where: { id: existing.id },
      data: {
        category: input.category,
        title: cleanTitle,
        amount: input.amountPkr,
        paymentMethod: accountToPaymentMethod(input.account),
      },
    });

    if (delta !== 0) {
      await appendLedgerTransaction(tx, {
        businessId: input.businessId,
        partyName: input.category,
        direction: delta > 0 ? "OUT" : "IN",
        source: delta > 0 ? "EXPENSE" : "ADJUSTMENT",
        account: input.account,
        amountPkr: Math.abs(delta),
        referenceCode: generateDocCode("EXP-ADJ"),
        referenceId: existing.id,
        description: cleanTitle
          ? `Expense Updated (${input.category}: ${cleanTitle})`
          : `Expense Updated (${input.category})`,
        occurredAt: now,
      });

      await upsertDailyMetric(tx, input.businessId, existing.expenseDate, {
        expensesPkr: delta,
        moneyOutPkr: delta,
      });
    }

    return updated;
  });
}
