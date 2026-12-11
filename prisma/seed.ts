import "dotenv/config";
import bcrypt from "bcryptjs";
import { Pool } from "pg";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient, BusinessType } from "../src/generated/prisma/client";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error("DATABASE_URL is missing in environment.");
}

const pool = new Pool({ connectionString });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

const TRIAL_60_DAYS_MS = 60 * 24 * 60 * 60 * 1000;

async function upsertWorkspaceWithOwner(params: {
  ownerId: string;
  name: string;
  slug: string;
  businessType: BusinessType;
  monthlyPricePkr: number;
  city: string;
  phone: string;
}) {
  const trialEndsAt = new Date(Date.now() + TRIAL_60_DAYS_MS);

  const workspace = await prisma.businessWorkspace.upsert({
    where: { slug: params.slug },
    update: {
      name: params.name,
      businessType: params.businessType,
      monthlyPricePkr: params.monthlyPricePkr,
      city: params.city,
      phone: params.phone,
    },
    create: {
      ownerId: params.ownerId,
      name: params.name,
      slug: params.slug,
      businessType: params.businessType,
      monthlyPricePkr: params.monthlyPricePkr,
      city: params.city,
      phone: params.phone,
      trialEndsAt,
      subscriptionStatus: "TRIAL",
      disabledTabs: [],
    },
  });

  await prisma.businessStaff.upsert({
    where: {
      businessId_userId: {
        businessId: workspace.id,
        userId: params.ownerId,
      },
    },
    update: {
      role: "OWNER",
      isActive: true,
    },
    create: {
      businessId: workspace.id,
      userId: params.ownerId,
      role: "OWNER",
      permissions: ["*"],
      isActive: true,
    },
  });

  return workspace;
}

async function main() {
  const demoPasswordHash = await bcrypt.hash("Password123!", 10);
  const adminPasswordHash = await bcrypt.hash("Admin123!", 10);

  const demoUser = await prisma.user.upsert({
    where: { email: "arslan@businessos.pk" },
    update: {
      fullName: "Arslan Tariq",
      passwordHash: demoPasswordHash,
      isActive: true,
    },
    create: {
      email: "arslan@businessos.pk",
      fullName: "Arslan Tariq",
      phone: "0300-1112233",
      passwordHash: demoPasswordHash,
      isSuperAdmin: false,
      isActive: true,
    },
  });

  const adminUser = await prisma.user.upsert({
    where: { email: "admin@businessos.pk" },
    update: {
      username: "admin",
      fullName: "Platform Admin",
      passwordHash: adminPasswordHash,
      isSuperAdmin: true,
      isActive: true,
    },
    create: {
      email: "admin@businessos.pk",
      username: "admin",
      fullName: "Platform Admin",
      phone: "0300-9990000",
      passwordHash: adminPasswordHash,
      isSuperAdmin: true,
      isActive: true,
    },
  });

  const kiryana = await upsertWorkspaceWithOwner({
    ownerId: demoUser.id,
    name: "Al-Madina Kiryana",
    slug: "al-madina-kiryana",
    businessType: "KIRYANA",
    monthlyPricePkr: 2000,
    city: "Lahore",
    phone: "0300-4455661",
  });

  const medical = await upsertWorkspaceWithOwner({
    ownerId: demoUser.id,
    name: "Shifa Medical Store",
    slug: "shifa-medical-store",
    businessType: "MEDICAL",
    monthlyPricePkr: 3000,
    city: "Karachi",
    phone: "0321-7788992",
  });

  const realEstate = await upsertWorkspaceWithOwner({
    ownerId: demoUser.id,
    name: "City Heights Associates",
    slug: "city-heights-associates",
    businessType: "REAL_ESTATE",
    monthlyPricePkr: 4500,
    city: "Islamabad",
    phone: "0333-5566773",
  });

  // Seed sample catalog & parties for Al-Madina Kiryana (idempotent)
  const sampleItems = [
    { sku: "TAP-900", barcode: "8961001001", name: "Tapal Danedar 900g", category: "Tea", unit: "PACK", costPrice: 1450, salePrice: 1620, stockQty: 24, reorderLevel: 5 },
    { sku: "BAS-5KG", barcode: "8961001002", name: "Super Basmati Rice 5kg", category: "Grains", unit: "BAG", costPrice: 1750, salePrice: 1980, stockQty: 18, reorderLevel: 5 },
    { sku: "DAL-1L", barcode: "8961001003", name: "Dalda Cooking Oil 1L", category: "Oil & Ghee", unit: "PACK", costPrice: 510, salePrice: 560, stockQty: 40, reorderLevel: 10 },
    { sku: "NAT-800", barcode: "8961001004", name: "National Iodized Salt 800g", category: "Spices", unit: "PACK", costPrice: 65, salePrice: 80, stockQty: 4, reorderLevel: 10 },
  ];

  for (const item of sampleItems) {
    await prisma.inventoryItem.upsert({
      where: { businessId_sku: { businessId: kiryana.id, sku: item.sku } },
      update: {},
      create: { businessId: kiryana.id, ...item },
    });
  }

  const existingParties = await prisma.party.count({ where: { businessId: kiryana.id } });
  if (existingParties === 0) {
    const customer = await prisma.party.create({
      data: {
        businessId: kiryana.id,
        partyType: "CUSTOMER",
        name: "Tariq Mahmood",
        phone: "0301-4455112",
        city: "Lahore",
        currentBalance: 18500,
        balanceDir: "RECEIVABLE",
      },
    });
    const vendor = await prisma.party.create({
      data: {
        businessId: kiryana.id,
        partyType: "VENDOR",
        name: "Lahore Supply Co.",
        phone: "0322-9988771",
        city: "Lahore",
        currentBalance: 24000,
        balanceDir: "PAYABLE",
      },
    });

    const today = new Date();
    const bucket = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()));

    await prisma.dailyBusinessMetric.upsert({
      where: { businessId_metricDate: { businessId: kiryana.id, metricDate: bucket } },
      update: {},
      create: {
        businessId: kiryana.id,
        metricDate: bucket,
        salesCount: 6,
        grossSales: 48500,
        cogsTotal: 39200,
        expensesTotal: 3500,
        cashInTotal: 38500,
        cashOutTotal: 15500,
        khataIssued: 10000,
      },
    });

    await prisma.transaction.createMany({
      data: [
        {
          businessId: kiryana.id,
          partyId: customer.id,
          txnCode: "TXN-SEED1",
          direction: "IN",
          source: "SALE",
          account: "CASH",
          paymentMethod: "CASH",
          amount: 28500,
          partyName: "Counter Sale",
          referenceNo: "POS-SEED1",
          description: "Morning POS Counter Sales",
        },
        {
          businessId: kiryana.id,
          partyId: vendor.id,
          txnCode: "TXN-SEED2",
          direction: "OUT",
          source: "PURCHASE",
          account: "RAAST_BANK",
          paymentMethod: "BANK_TRANSFER",
          amount: 12000,
          partyName: vendor.name,
          referenceNo: "PUR-SEED1",
          description: "Partial Vendor Payment",
        },
        {
          businessId: kiryana.id,
          txnCode: "TXN-SEED3",
          direction: "OUT",
          source: "EXPENSE",
          account: "CASH",
          paymentMethod: "CASH",
          amount: 3500,
          partyName: "Electricity & Utilities",
          referenceNo: "EXP-SEED1",
          description: "Shop Generator Fuel",
        },
      ],
      skipDuplicates: true,
    });
  }

  console.log("Seeded businessOS accounts:", {
    demoUser: { email: demoUser.email, id: demoUser.id },
    adminUser: { username: adminUser.username, email: adminUser.email, id: adminUser.id },
    workspaces: [
      { id: kiryana.id, name: kiryana.name, type: kiryana.businessType, pricePkr: kiryana.monthlyPricePkr },
      { id: medical.id, name: medical.name, type: medical.businessType, pricePkr: medical.monthlyPricePkr },
      { id: realEstate.id, name: realEstate.name, type: realEstate.businessType, pricePkr: realEstate.monthlyPricePkr },
    ],
  });
}

main()
  .catch((error) => {
    console.error("Seed failed:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
    await pool.end();
  });
