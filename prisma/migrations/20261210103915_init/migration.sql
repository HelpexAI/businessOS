-- CreateEnum
CREATE TYPE "BusinessType" AS ENUM ('KIRYANA', 'MEDICAL', 'ELECTRONICS', 'WHOLESALE', 'REAL_ESTATE');

-- CreateEnum
CREATE TYPE "SubscriptionStatus" AS ENUM ('TRIAL', 'ACTIVE', 'PAST_DUE', 'SUSPENDED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "StaffRole" AS ENUM ('OWNER', 'MANAGER', 'CASHIER', 'ACCOUNTANT', 'INVENTORY_CLERK', 'SALES_AGENT');

-- CreateEnum
CREATE TYPE "PartyType" AS ENUM ('CUSTOMER', 'VENDOR', 'TENANT', 'BUYER', 'BOTH');

-- CreateEnum
CREATE TYPE "PaymentMethod" AS ENUM ('CASH', 'BANK_TRANSFER', 'JAZZCASH', 'EASYPAISA', 'CARD', 'CREDIT_KHATA', 'CHEQUE');

-- CreateEnum
CREATE TYPE "SaleStatus" AS ENUM ('COMPLETED', 'HOLD', 'VOID', 'REFUNDED');

-- CreateEnum
CREATE TYPE "InvoiceType" AS ENUM ('WHOLESALE', 'RENT', 'INSTALLMENT', 'CREDIT', 'RETAIL');

-- CreateEnum
CREATE TYPE "InvoiceStatus" AS ENUM ('DRAFT', 'ISSUED', 'PARTIAL', 'PAID', 'OVERDUE', 'CANCELLED');

-- CreateEnum
CREATE TYPE "PurchaseStatus" AS ENUM ('DRAFT', 'ORDERED', 'RECEIVED', 'PARTIAL', 'CANCELLED');

-- CreateEnum
CREATE TYPE "KhataDirection" AS ENUM ('RECEIVABLE', 'PAYABLE');

-- CreateEnum
CREATE TYPE "KhataEntryType" AS ENUM ('DEBIT', 'CREDIT', 'SETTLEMENT');

-- CreateEnum
CREATE TYPE "TransactionDirection" AS ENUM ('IN', 'OUT');

-- CreateEnum
CREATE TYPE "TransactionSource" AS ENUM ('SALE', 'INVOICE', 'PURCHASE', 'KHATA', 'EXPENSE', 'RENT', 'INSTALLMENT', 'COMMISSION', 'ADJUSTMENT');

-- CreateEnum
CREATE TYPE "StockAdjustmentReason" AS ENUM ('DAMAGE', 'SPOILAGE', 'SHRINKAGE', 'COUNT_CORRECTION', 'OPENING_STOCK', 'RETURN_TO_SHELF');

-- CreateEnum
CREATE TYPE "StockAuditStatus" AS ENUM ('IN_PROGRESS', 'COMPLETED', 'DISCREPANCY_REVIEW');

-- CreateEnum
CREATE TYPE "ExpiryReturnStatus" AS ENUM ('PENDING', 'SUBMITTED_TO_DISTRIBUTOR', 'CREDITED', 'REJECTED');

-- CreateEnum
CREATE TYPE "TransferStatus" AS ENUM ('PENDING', 'IN_TRANSIT', 'RECEIVED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "ChallanStatus" AS ENUM ('PACKED', 'DISPATCHED', 'DELIVERED', 'RETURNED');

-- CreateEnum
CREATE TYPE "DeviceSerialStatus" AS ENUM ('IN_STOCK', 'SOLD', 'ON_INSTALLMENT', 'IN_REPAIR', 'RETURNED');

-- CreateEnum
CREATE TYPE "InstallmentStatus" AS ENUM ('ACTIVE', 'COMPLETED', 'DEFAULTED', 'SETTLED_EARLY');

-- CreateEnum
CREATE TYPE "RepairTicketStatus" AS ENUM ('RECEIVED', 'DIAGNOSING', 'AWAITING_PARTS', 'REPAIRED', 'DELIVERED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "PropertyUnitType" AS ENUM ('SHOP', 'APARTMENT', 'HOUSE', 'PLOT', 'OFFICE', 'WAREHOUSE');

-- CreateEnum
CREATE TYPE "PropertyOccupancyStatus" AS ENUM ('VACANT', 'RENTED', 'SOLD_INSTALLMENT', 'SOLD_FULL', 'MAINTENANCE');

-- CreateEnum
CREATE TYPE "MeterBillStatus" AS ENUM ('UNPAID', 'PARTIAL', 'PAID');

-- CreateEnum
CREATE TYPE "CommissionStatus" AS ENUM ('PENDING', 'APPROVED', 'PAID', 'CANCELLED');

-- CreateTable
CREATE TABLE "User" (
    "id" UUID NOT NULL,
    "email" TEXT NOT NULL,
    "phone" TEXT,
    "fullName" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "isSuperAdmin" BOOLEAN NOT NULL DEFAULT false,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BusinessWorkspace" (
    "id" UUID NOT NULL,
    "ownerId" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "businessType" "BusinessType" NOT NULL,
    "phone" TEXT,
    "address" TEXT,
    "city" TEXT,
    "ntnNumber" TEXT,
    "monthlyPricePkr" INTEGER NOT NULL,
    "trialEndsAt" TIMESTAMP(3) NOT NULL,
    "subscriptionStatus" "SubscriptionStatus" NOT NULL DEFAULT 'TRIAL',
    "disabledTabs" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "receiptHeader" TEXT,
    "receiptFooter" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BusinessWorkspace_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BusinessStaff" (
    "id" UUID NOT NULL,
    "businessId" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "role" "StaffRole" NOT NULL DEFAULT 'CASHIER',
    "permissions" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BusinessStaff_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InventoryItem" (
    "id" UUID NOT NULL,
    "businessId" UUID NOT NULL,
    "sku" TEXT,
    "barcode" TEXT,
    "name" TEXT NOT NULL,
    "category" TEXT,
    "unit" TEXT NOT NULL DEFAULT 'PCS',
    "costPrice" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "salePrice" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "wholesalePrice" DECIMAL(14,2),
    "stockQty" DECIMAL(12,3) NOT NULL DEFAULT 0,
    "reorderLevel" DECIMAL(12,3) NOT NULL DEFAULT 0,
    "taxRate" DECIMAL(5,2) NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "InventoryItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Party" (
    "id" UUID NOT NULL,
    "businessId" UUID NOT NULL,
    "partyType" "PartyType" NOT NULL DEFAULT 'CUSTOMER',
    "name" TEXT NOT NULL,
    "phone" TEXT,
    "cnic" TEXT,
    "address" TEXT,
    "city" TEXT,
    "creditLimit" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "currentBalance" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "balanceDir" "KhataDirection" NOT NULL DEFAULT 'RECEIVABLE',
    "notes" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Party_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Sale" (
    "id" UUID NOT NULL,
    "businessId" UUID NOT NULL,
    "partyId" UUID,
    "receiptNo" TEXT NOT NULL,
    "status" "SaleStatus" NOT NULL DEFAULT 'COMPLETED',
    "paymentMethod" "PaymentMethod" NOT NULL DEFAULT 'CASH',
    "subtotal" DECIMAL(14,2) NOT NULL,
    "discountTotal" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "taxTotal" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "grandTotal" DECIMAL(14,2) NOT NULL,
    "paidAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "changeAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "receiptFormat" TEXT NOT NULL DEFAULT 'THERMAL_80MM',
    "receiptData" JSONB,
    "cashierName" TEXT,
    "notes" TEXT,
    "soldAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Sale_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SaleItem" (
    "id" UUID NOT NULL,
    "businessId" UUID NOT NULL,
    "saleId" UUID NOT NULL,
    "inventoryItemId" UUID,
    "itemName" TEXT NOT NULL,
    "unit" TEXT NOT NULL DEFAULT 'PCS',
    "quantity" DECIMAL(12,3) NOT NULL,
    "unitPrice" DECIMAL(14,2) NOT NULL,
    "costPrice" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "discountAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "lineTotal" DECIMAL(14,2) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SaleItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Invoice" (
    "id" UUID NOT NULL,
    "businessId" UUID NOT NULL,
    "partyId" UUID,
    "invoiceNo" TEXT NOT NULL,
    "invoiceType" "InvoiceType" NOT NULL DEFAULT 'CREDIT',
    "status" "InvoiceStatus" NOT NULL DEFAULT 'ISSUED',
    "issueDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "dueDate" TIMESTAMP(3),
    "subtotal" DECIMAL(14,2) NOT NULL,
    "discountTotal" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "taxTotal" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "grandTotal" DECIMAL(14,2) NOT NULL,
    "paidAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "balanceDue" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "referenceId" UUID,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Invoice_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InvoiceItem" (
    "id" UUID NOT NULL,
    "businessId" UUID NOT NULL,
    "invoiceId" UUID NOT NULL,
    "inventoryItemId" UUID,
    "description" TEXT NOT NULL,
    "quantity" DECIMAL(12,3) NOT NULL,
    "unitPrice" DECIMAL(14,2) NOT NULL,
    "taxAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "lineTotal" DECIMAL(14,2) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "InvoiceItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Purchase" (
    "id" UUID NOT NULL,
    "businessId" UUID NOT NULL,
    "partyId" UUID,
    "billNo" TEXT NOT NULL,
    "status" "PurchaseStatus" NOT NULL DEFAULT 'RECEIVED',
    "subtotal" DECIMAL(14,2) NOT NULL,
    "taxTotal" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "grandTotal" DECIMAL(14,2) NOT NULL,
    "paidAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "purchasedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Purchase_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PurchaseItem" (
    "id" UUID NOT NULL,
    "businessId" UUID NOT NULL,
    "purchaseId" UUID NOT NULL,
    "inventoryItemId" UUID,
    "itemName" TEXT NOT NULL,
    "quantity" DECIMAL(12,3) NOT NULL,
    "unitCost" DECIMAL(14,2) NOT NULL,
    "lineTotal" DECIMAL(14,2) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PurchaseItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "KhataEntry" (
    "id" UUID NOT NULL,
    "businessId" UUID NOT NULL,
    "partyId" UUID NOT NULL,
    "direction" "KhataDirection" NOT NULL,
    "entryType" "KhataEntryType" NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "balanceAfter" DECIMAL(14,2) NOT NULL,
    "referenceNo" TEXT,
    "description" TEXT,
    "entryDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "KhataEntry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Expense" (
    "id" UUID NOT NULL,
    "businessId" UUID NOT NULL,
    "category" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "paymentMethod" "PaymentMethod" NOT NULL DEFAULT 'CASH',
    "expenseDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Expense_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Transaction" (
    "id" UUID NOT NULL,
    "businessId" UUID NOT NULL,
    "partyId" UUID,
    "direction" "TransactionDirection" NOT NULL,
    "source" "TransactionSource" NOT NULL,
    "paymentMethod" "PaymentMethod" NOT NULL DEFAULT 'CASH',
    "amount" DECIMAL(14,2) NOT NULL,
    "referenceNo" TEXT,
    "referenceId" UUID,
    "description" TEXT,
    "occurredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Transaction_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DailyBusinessMetric" (
    "id" UUID NOT NULL,
    "businessId" UUID NOT NULL,
    "metricDate" DATE NOT NULL,
    "salesCount" INTEGER NOT NULL DEFAULT 0,
    "grossSales" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "cashInTotal" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "cashOutTotal" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "expensesTotal" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "purchasesTotal" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "khataIssued" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "khataCollected" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "estimatedProfit" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DailyBusinessMetric_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StockAdjustment" (
    "id" UUID NOT NULL,
    "businessId" UUID NOT NULL,
    "inventoryItemId" UUID NOT NULL,
    "reason" "StockAdjustmentReason" NOT NULL,
    "quantityDelta" DECIMAL(12,3) NOT NULL,
    "previousStock" DECIMAL(12,3) NOT NULL,
    "newStock" DECIMAL(12,3) NOT NULL,
    "notes" TEXT,
    "adjustedBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StockAdjustment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StockAudit" (
    "id" UUID NOT NULL,
    "businessId" UUID NOT NULL,
    "auditTitle" TEXT NOT NULL,
    "status" "StockAuditStatus" NOT NULL DEFAULT 'IN_PROGRESS',
    "totalItemsChecked" INTEGER NOT NULL DEFAULT 0,
    "discrepancyCount" INTEGER NOT NULL DEFAULT 0,
    "varianceValuePkr" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "snapshot" JSONB,
    "auditedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "StockAudit_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MedicineBatch" (
    "id" UUID NOT NULL,
    "businessId" UUID NOT NULL,
    "inventoryItemId" UUID NOT NULL,
    "batchNumber" TEXT NOT NULL,
    "manufacturer" TEXT,
    "formulaName" TEXT,
    "expiryDate" DATE NOT NULL,
    "quantityOnHand" DECIMAL(12,3) NOT NULL,
    "purchaseRate" DECIMAL(14,2) NOT NULL,
    "mrpRate" DECIMAL(14,2) NOT NULL,
    "isNarcotic" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MedicineBatch_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ExpiryReturn" (
    "id" UUID NOT NULL,
    "businessId" UUID NOT NULL,
    "medicineBatchId" UUID NOT NULL,
    "distributorName" TEXT,
    "quantity" DECIMAL(12,3) NOT NULL,
    "claimAmount" DECIMAL(14,2) NOT NULL,
    "status" "ExpiryReturnStatus" NOT NULL DEFAULT 'PENDING',
    "returnedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ExpiryReturn_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ControlledDispensingLog" (
    "id" UUID NOT NULL,
    "businessId" UUID NOT NULL,
    "medicineBatchId" UUID,
    "medicineName" TEXT NOT NULL,
    "patientName" TEXT NOT NULL,
    "patientCnic" TEXT,
    "prescriberName" TEXT NOT NULL,
    "prescriptionRef" TEXT,
    "quantityDispensed" DECIMAL(12,3) NOT NULL,
    "dispensedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ControlledDispensingLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Godown" (
    "id" UUID NOT NULL,
    "businessId" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "location" TEXT,
    "managerName" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Godown_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StockTransfer" (
    "id" UUID NOT NULL,
    "businessId" UUID NOT NULL,
    "fromGodownId" UUID NOT NULL,
    "toGodownId" UUID NOT NULL,
    "inventoryItemId" UUID NOT NULL,
    "quantity" DECIMAL(12,3) NOT NULL,
    "status" "TransferStatus" NOT NULL DEFAULT 'PENDING',
    "transferredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "StockTransfer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SalesRoute" (
    "id" UUID NOT NULL,
    "businessId" UUID NOT NULL,
    "routeName" TEXT NOT NULL,
    "areaCoverage" TEXT,
    "assignedRep" TEXT,
    "visitDay" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SalesRoute_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DispatchChallan" (
    "id" UUID NOT NULL,
    "businessId" UUID NOT NULL,
    "challanNo" TEXT NOT NULL,
    "salesRouteId" UUID,
    "godownId" UUID,
    "partyId" UUID,
    "vehicleNo" TEXT,
    "driverName" TEXT,
    "status" "ChallanStatus" NOT NULL DEFAULT 'PACKED',
    "dispatchedAt" TIMESTAMP(3),
    "deliveredAt" TIMESTAMP(3),
    "manifestItems" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DispatchChallan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DeviceSerial" (
    "id" UUID NOT NULL,
    "businessId" UUID NOT NULL,
    "inventoryItemId" UUID NOT NULL,
    "imeiOrSerial" TEXT NOT NULL,
    "secondaryImei" TEXT,
    "brandModel" TEXT NOT NULL,
    "warrantyMonths" INTEGER NOT NULL DEFAULT 12,
    "warrantyEndsAt" TIMESTAMP(3),
    "status" "DeviceSerialStatus" NOT NULL DEFAULT 'IN_STOCK',
    "soldSaleId" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DeviceSerial_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InstallmentPlan" (
    "id" UUID NOT NULL,
    "businessId" UUID NOT NULL,
    "partyId" UUID NOT NULL,
    "deviceSerialId" UUID,
    "planNo" TEXT NOT NULL,
    "principalAmount" DECIMAL(14,2) NOT NULL,
    "downPayment" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "markupAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "totalPayable" DECIMAL(14,2) NOT NULL,
    "paidAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "tenureMonths" INTEGER NOT NULL,
    "monthlyInstallment" DECIMAL(14,2) NOT NULL,
    "nextDueDate" TIMESTAMP(3),
    "guarantorName" TEXT,
    "guarantorPhone" TEXT,
    "status" "InstallmentStatus" NOT NULL DEFAULT 'ACTIVE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "InstallmentPlan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RepairTicket" (
    "id" UUID NOT NULL,
    "businessId" UUID NOT NULL,
    "partyId" UUID,
    "ticketNo" TEXT NOT NULL,
    "customerName" TEXT NOT NULL,
    "customerPhone" TEXT,
    "deviceName" TEXT NOT NULL,
    "imeiOrSerial" TEXT,
    "faultSummary" TEXT NOT NULL,
    "estimatedCost" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "finalCost" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "advancePaid" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "status" "RepairTicketStatus" NOT NULL DEFAULT 'RECEIVED',
    "receivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RepairTicket_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PropertyUnit" (
    "id" UUID NOT NULL,
    "businessId" UUID NOT NULL,
    "projectName" TEXT NOT NULL,
    "unitCode" TEXT NOT NULL,
    "unitType" "PropertyUnitType" NOT NULL,
    "areaSize" TEXT,
    "monthlyRent" DECIMAL(14,2),
    "salePrice" DECIMAL(14,2),
    "securityDeposit" DECIMAL(14,2),
    "tenantPartyId" UUID,
    "occupancyStatus" "PropertyOccupancyStatus" NOT NULL DEFAULT 'VACANT',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PropertyUnit_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RentMeterBill" (
    "id" UUID NOT NULL,
    "businessId" UUID NOT NULL,
    "propertyUnitId" UUID NOT NULL,
    "partyId" UUID,
    "billingMonth" TEXT NOT NULL,
    "rentAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "electricityPrev" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "electricityCurr" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "electricityAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "gasAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "waterMaintenance" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "totalAmount" DECIMAL(14,2) NOT NULL,
    "paidAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "status" "MeterBillStatus" NOT NULL DEFAULT 'UNPAID',
    "dueDate" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RentMeterBill_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PropertyInstallment" (
    "id" UUID NOT NULL,
    "businessId" UUID NOT NULL,
    "propertyUnitId" UUID NOT NULL,
    "partyId" UUID NOT NULL,
    "scheduleNo" TEXT NOT NULL,
    "totalPrice" DECIMAL(14,2) NOT NULL,
    "bookingDownPay" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "paidAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "installmentAmount" DECIMAL(14,2) NOT NULL,
    "frequency" TEXT NOT NULL DEFAULT 'MONTHLY',
    "nextDueDate" TIMESTAMP(3),
    "status" "InstallmentStatus" NOT NULL DEFAULT 'ACTIVE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PropertyInstallment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AgentCommission" (
    "id" UUID NOT NULL,
    "businessId" UUID NOT NULL,
    "propertyUnitId" UUID,
    "agentName" TEXT NOT NULL,
    "agentPhone" TEXT,
    "dealValue" DECIMAL(14,2) NOT NULL,
    "commissionRate" DECIMAL(5,2) NOT NULL,
    "commissionAmount" DECIMAL(14,2) NOT NULL,
    "paidAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "status" "CommissionStatus" NOT NULL DEFAULT 'PENDING',
    "dealDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AgentCommission_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE UNIQUE INDEX "User_phone_key" ON "User"("phone");

-- CreateIndex
CREATE UNIQUE INDEX "BusinessWorkspace_slug_key" ON "BusinessWorkspace"("slug");

-- CreateIndex
CREATE INDEX "BusinessWorkspace_ownerId_createdAt_idx" ON "BusinessWorkspace"("ownerId", "createdAt");

-- CreateIndex
CREATE INDEX "BusinessWorkspace_businessType_subscriptionStatus_idx" ON "BusinessWorkspace"("businessType", "subscriptionStatus");

-- CreateIndex
CREATE INDEX "BusinessStaff_businessId_role_isActive_idx" ON "BusinessStaff"("businessId", "role", "isActive");

-- CreateIndex
CREATE UNIQUE INDEX "BusinessStaff_businessId_userId_key" ON "BusinessStaff"("businessId", "userId");

-- CreateIndex
CREATE INDEX "InventoryItem_businessId_name_idx" ON "InventoryItem"("businessId", "name");

-- CreateIndex
CREATE INDEX "InventoryItem_businessId_barcode_idx" ON "InventoryItem"("businessId", "barcode");

-- CreateIndex
CREATE INDEX "InventoryItem_businessId_isActive_stockQty_idx" ON "InventoryItem"("businessId", "isActive", "stockQty");

-- CreateIndex
CREATE UNIQUE INDEX "InventoryItem_businessId_sku_key" ON "InventoryItem"("businessId", "sku");

-- CreateIndex
CREATE INDEX "Party_businessId_partyType_isActive_idx" ON "Party"("businessId", "partyType", "isActive");

-- CreateIndex
CREATE INDEX "Party_businessId_name_idx" ON "Party"("businessId", "name");

-- CreateIndex
CREATE INDEX "Party_businessId_phone_idx" ON "Party"("businessId", "phone");

-- CreateIndex
CREATE INDEX "Sale_businessId_soldAt_idx" ON "Sale"("businessId", "soldAt");

-- CreateIndex
CREATE INDEX "Sale_businessId_status_createdAt_idx" ON "Sale"("businessId", "status", "createdAt");

-- CreateIndex
CREATE INDEX "Sale_businessId_partyId_idx" ON "Sale"("businessId", "partyId");

-- CreateIndex
CREATE UNIQUE INDEX "Sale_businessId_receiptNo_key" ON "Sale"("businessId", "receiptNo");

-- CreateIndex
CREATE INDEX "SaleItem_businessId_saleId_idx" ON "SaleItem"("businessId", "saleId");

-- CreateIndex
CREATE INDEX "SaleItem_businessId_inventoryItemId_idx" ON "SaleItem"("businessId", "inventoryItemId");

-- CreateIndex
CREATE INDEX "Invoice_businessId_status_dueDate_idx" ON "Invoice"("businessId", "status", "dueDate");

-- CreateIndex
CREATE INDEX "Invoice_businessId_invoiceType_createdAt_idx" ON "Invoice"("businessId", "invoiceType", "createdAt");

-- CreateIndex
CREATE INDEX "Invoice_businessId_partyId_idx" ON "Invoice"("businessId", "partyId");

-- CreateIndex
CREATE UNIQUE INDEX "Invoice_businessId_invoiceNo_key" ON "Invoice"("businessId", "invoiceNo");

-- CreateIndex
CREATE INDEX "InvoiceItem_businessId_invoiceId_idx" ON "InvoiceItem"("businessId", "invoiceId");

-- CreateIndex
CREATE INDEX "InvoiceItem_businessId_inventoryItemId_idx" ON "InvoiceItem"("businessId", "inventoryItemId");

-- CreateIndex
CREATE INDEX "Purchase_businessId_purchasedAt_idx" ON "Purchase"("businessId", "purchasedAt");

-- CreateIndex
CREATE INDEX "Purchase_businessId_status_idx" ON "Purchase"("businessId", "status");

-- CreateIndex
CREATE INDEX "Purchase_businessId_partyId_idx" ON "Purchase"("businessId", "partyId");

-- CreateIndex
CREATE UNIQUE INDEX "Purchase_businessId_billNo_key" ON "Purchase"("businessId", "billNo");

-- CreateIndex
CREATE INDEX "PurchaseItem_businessId_purchaseId_idx" ON "PurchaseItem"("businessId", "purchaseId");

-- CreateIndex
CREATE INDEX "PurchaseItem_businessId_inventoryItemId_idx" ON "PurchaseItem"("businessId", "inventoryItemId");

-- CreateIndex
CREATE INDEX "KhataEntry_businessId_partyId_entryDate_idx" ON "KhataEntry"("businessId", "partyId", "entryDate");

-- CreateIndex
CREATE INDEX "KhataEntry_businessId_createdAt_idx" ON "KhataEntry"("businessId", "createdAt");

-- CreateIndex
CREATE INDEX "Expense_businessId_expenseDate_idx" ON "Expense"("businessId", "expenseDate");

-- CreateIndex
CREATE INDEX "Expense_businessId_category_idx" ON "Expense"("businessId", "category");

-- CreateIndex
CREATE INDEX "Transaction_businessId_occurredAt_idx" ON "Transaction"("businessId", "occurredAt");

-- CreateIndex
CREATE INDEX "Transaction_businessId_direction_occurredAt_idx" ON "Transaction"("businessId", "direction", "occurredAt");

-- CreateIndex
CREATE INDEX "Transaction_businessId_source_createdAt_idx" ON "Transaction"("businessId", "source", "createdAt");

-- CreateIndex
CREATE INDEX "Transaction_businessId_partyId_idx" ON "Transaction"("businessId", "partyId");

-- CreateIndex
CREATE INDEX "DailyBusinessMetric_businessId_metricDate_idx" ON "DailyBusinessMetric"("businessId", "metricDate");

-- CreateIndex
CREATE UNIQUE INDEX "DailyBusinessMetric_businessId_metricDate_key" ON "DailyBusinessMetric"("businessId", "metricDate");

-- CreateIndex
CREATE INDEX "StockAdjustment_businessId_createdAt_idx" ON "StockAdjustment"("businessId", "createdAt");

-- CreateIndex
CREATE INDEX "StockAdjustment_businessId_inventoryItemId_idx" ON "StockAdjustment"("businessId", "inventoryItemId");

-- CreateIndex
CREATE INDEX "StockAudit_businessId_auditedAt_idx" ON "StockAudit"("businessId", "auditedAt");

-- CreateIndex
CREATE INDEX "StockAudit_businessId_status_idx" ON "StockAudit"("businessId", "status");

-- CreateIndex
CREATE INDEX "MedicineBatch_businessId_expiryDate_idx" ON "MedicineBatch"("businessId", "expiryDate");

-- CreateIndex
CREATE INDEX "MedicineBatch_businessId_isNarcotic_idx" ON "MedicineBatch"("businessId", "isNarcotic");

-- CreateIndex
CREATE UNIQUE INDEX "MedicineBatch_businessId_inventoryItemId_batchNumber_key" ON "MedicineBatch"("businessId", "inventoryItemId", "batchNumber");

-- CreateIndex
CREATE INDEX "ExpiryReturn_businessId_status_returnedAt_idx" ON "ExpiryReturn"("businessId", "status", "returnedAt");

-- CreateIndex
CREATE INDEX "ExpiryReturn_businessId_medicineBatchId_idx" ON "ExpiryReturn"("businessId", "medicineBatchId");

-- CreateIndex
CREATE INDEX "ControlledDispensingLog_businessId_dispensedAt_idx" ON "ControlledDispensingLog"("businessId", "dispensedAt");

-- CreateIndex
CREATE INDEX "ControlledDispensingLog_businessId_medicineBatchId_idx" ON "ControlledDispensingLog"("businessId", "medicineBatchId");

-- CreateIndex
CREATE INDEX "Godown_businessId_isActive_idx" ON "Godown"("businessId", "isActive");

-- CreateIndex
CREATE UNIQUE INDEX "Godown_businessId_code_key" ON "Godown"("businessId", "code");

-- CreateIndex
CREATE INDEX "StockTransfer_businessId_status_transferredAt_idx" ON "StockTransfer"("businessId", "status", "transferredAt");

-- CreateIndex
CREATE INDEX "StockTransfer_businessId_fromGodownId_toGodownId_idx" ON "StockTransfer"("businessId", "fromGodownId", "toGodownId");

-- CreateIndex
CREATE INDEX "SalesRoute_businessId_isActive_idx" ON "SalesRoute"("businessId", "isActive");

-- CreateIndex
CREATE INDEX "DispatchChallan_businessId_status_createdAt_idx" ON "DispatchChallan"("businessId", "status", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "DispatchChallan_businessId_challanNo_key" ON "DispatchChallan"("businessId", "challanNo");

-- CreateIndex
CREATE INDEX "DeviceSerial_businessId_status_idx" ON "DeviceSerial"("businessId", "status");

-- CreateIndex
CREATE INDEX "DeviceSerial_businessId_inventoryItemId_idx" ON "DeviceSerial"("businessId", "inventoryItemId");

-- CreateIndex
CREATE UNIQUE INDEX "DeviceSerial_businessId_imeiOrSerial_key" ON "DeviceSerial"("businessId", "imeiOrSerial");

-- CreateIndex
CREATE INDEX "InstallmentPlan_businessId_status_nextDueDate_idx" ON "InstallmentPlan"("businessId", "status", "nextDueDate");

-- CreateIndex
CREATE INDEX "InstallmentPlan_businessId_partyId_idx" ON "InstallmentPlan"("businessId", "partyId");

-- CreateIndex
CREATE UNIQUE INDEX "InstallmentPlan_businessId_planNo_key" ON "InstallmentPlan"("businessId", "planNo");

-- CreateIndex
CREATE INDEX "RepairTicket_businessId_status_receivedAt_idx" ON "RepairTicket"("businessId", "status", "receivedAt");

-- CreateIndex
CREATE UNIQUE INDEX "RepairTicket_businessId_ticketNo_key" ON "RepairTicket"("businessId", "ticketNo");

-- CreateIndex
CREATE INDEX "PropertyUnit_businessId_occupancyStatus_idx" ON "PropertyUnit"("businessId", "occupancyStatus");

-- CreateIndex
CREATE INDEX "PropertyUnit_businessId_unitType_idx" ON "PropertyUnit"("businessId", "unitType");

-- CreateIndex
CREATE UNIQUE INDEX "PropertyUnit_businessId_projectName_unitCode_key" ON "PropertyUnit"("businessId", "projectName", "unitCode");

-- CreateIndex
CREATE INDEX "RentMeterBill_businessId_status_billingMonth_idx" ON "RentMeterBill"("businessId", "status", "billingMonth");

-- CreateIndex
CREATE UNIQUE INDEX "RentMeterBill_businessId_propertyUnitId_billingMonth_key" ON "RentMeterBill"("businessId", "propertyUnitId", "billingMonth");

-- CreateIndex
CREATE INDEX "PropertyInstallment_businessId_status_nextDueDate_idx" ON "PropertyInstallment"("businessId", "status", "nextDueDate");

-- CreateIndex
CREATE INDEX "PropertyInstallment_businessId_propertyUnitId_idx" ON "PropertyInstallment"("businessId", "propertyUnitId");

-- CreateIndex
CREATE UNIQUE INDEX "PropertyInstallment_businessId_scheduleNo_key" ON "PropertyInstallment"("businessId", "scheduleNo");

-- CreateIndex
CREATE INDEX "AgentCommission_businessId_status_dealDate_idx" ON "AgentCommission"("businessId", "status", "dealDate");

-- CreateIndex
CREATE INDEX "AgentCommission_businessId_agentName_idx" ON "AgentCommission"("businessId", "agentName");

-- AddForeignKey
ALTER TABLE "BusinessWorkspace" ADD CONSTRAINT "BusinessWorkspace_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BusinessStaff" ADD CONSTRAINT "BusinessStaff_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "BusinessWorkspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BusinessStaff" ADD CONSTRAINT "BusinessStaff_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InventoryItem" ADD CONSTRAINT "InventoryItem_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "BusinessWorkspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Party" ADD CONSTRAINT "Party_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "BusinessWorkspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Sale" ADD CONSTRAINT "Sale_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "BusinessWorkspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Sale" ADD CONSTRAINT "Sale_partyId_fkey" FOREIGN KEY ("partyId") REFERENCES "Party"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SaleItem" ADD CONSTRAINT "SaleItem_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "BusinessWorkspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SaleItem" ADD CONSTRAINT "SaleItem_saleId_fkey" FOREIGN KEY ("saleId") REFERENCES "Sale"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SaleItem" ADD CONSTRAINT "SaleItem_inventoryItemId_fkey" FOREIGN KEY ("inventoryItemId") REFERENCES "InventoryItem"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Invoice" ADD CONSTRAINT "Invoice_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "BusinessWorkspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Invoice" ADD CONSTRAINT "Invoice_partyId_fkey" FOREIGN KEY ("partyId") REFERENCES "Party"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InvoiceItem" ADD CONSTRAINT "InvoiceItem_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "BusinessWorkspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InvoiceItem" ADD CONSTRAINT "InvoiceItem_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES "Invoice"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InvoiceItem" ADD CONSTRAINT "InvoiceItem_inventoryItemId_fkey" FOREIGN KEY ("inventoryItemId") REFERENCES "InventoryItem"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Purchase" ADD CONSTRAINT "Purchase_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "BusinessWorkspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Purchase" ADD CONSTRAINT "Purchase_partyId_fkey" FOREIGN KEY ("partyId") REFERENCES "Party"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PurchaseItem" ADD CONSTRAINT "PurchaseItem_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "BusinessWorkspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PurchaseItem" ADD CONSTRAINT "PurchaseItem_purchaseId_fkey" FOREIGN KEY ("purchaseId") REFERENCES "Purchase"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PurchaseItem" ADD CONSTRAINT "PurchaseItem_inventoryItemId_fkey" FOREIGN KEY ("inventoryItemId") REFERENCES "InventoryItem"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "KhataEntry" ADD CONSTRAINT "KhataEntry_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "BusinessWorkspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "KhataEntry" ADD CONSTRAINT "KhataEntry_partyId_fkey" FOREIGN KEY ("partyId") REFERENCES "Party"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Expense" ADD CONSTRAINT "Expense_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "BusinessWorkspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Transaction" ADD CONSTRAINT "Transaction_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "BusinessWorkspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Transaction" ADD CONSTRAINT "Transaction_partyId_fkey" FOREIGN KEY ("partyId") REFERENCES "Party"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DailyBusinessMetric" ADD CONSTRAINT "DailyBusinessMetric_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "BusinessWorkspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StockAdjustment" ADD CONSTRAINT "StockAdjustment_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "BusinessWorkspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StockAudit" ADD CONSTRAINT "StockAudit_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "BusinessWorkspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MedicineBatch" ADD CONSTRAINT "MedicineBatch_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "BusinessWorkspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ExpiryReturn" ADD CONSTRAINT "ExpiryReturn_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "BusinessWorkspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ControlledDispensingLog" ADD CONSTRAINT "ControlledDispensingLog_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "BusinessWorkspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Godown" ADD CONSTRAINT "Godown_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "BusinessWorkspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StockTransfer" ADD CONSTRAINT "StockTransfer_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "BusinessWorkspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SalesRoute" ADD CONSTRAINT "SalesRoute_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "BusinessWorkspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DispatchChallan" ADD CONSTRAINT "DispatchChallan_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "BusinessWorkspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DeviceSerial" ADD CONSTRAINT "DeviceSerial_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "BusinessWorkspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InstallmentPlan" ADD CONSTRAINT "InstallmentPlan_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "BusinessWorkspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RepairTicket" ADD CONSTRAINT "RepairTicket_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "BusinessWorkspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PropertyUnit" ADD CONSTRAINT "PropertyUnit_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "BusinessWorkspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RentMeterBill" ADD CONSTRAINT "RentMeterBill_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "BusinessWorkspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PropertyInstallment" ADD CONSTRAINT "PropertyInstallment_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "BusinessWorkspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AgentCommission" ADD CONSTRAINT "AgentCommission_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "BusinessWorkspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;
