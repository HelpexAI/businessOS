import type { BusinessType } from "@/generated/prisma/enums";

export type BusinessSlug =
  | "kiryana"
  | "medical"
  | "electronics"
  | "wholesale"
  | "real-estate";

export interface PublicBusinessDefinition {
  slug: BusinessSlug;
  businessType: BusinessType;
  name: string;
  shortNavSummary: string;
  headline: string;
  heroSummary: string;
  cardSummary: string;
  snapshotTitle: string;
  snapshotKpis: Array<{
    label: string;
    value: string;
    note: string;
    tone: "default" | "positive" | "negative" | "warning";
  }>;
  workflows: Array<{
    area: string;
    whatYouTrack: string;
    ledgerImpact: string;
  }>;
  highlights: string[];
}

export const PUBLIC_BUSINESSES: readonly PublicBusinessDefinition[] = [
  {
    slug: "kiryana",
    businessType: "KIRYANA",
    name: "Kiryana & Retail",
    shortNavSummary: "Counter billing, loose-weight stock, shelf audits, and customer khata.",
    headline: "Daily counter sales, stock control, and customer khata for Kiryana & Retail.",
    heroSummary:
      "Serve walk-in buyers in seconds with barcode and quick-pick POS, track loose-weight and packed inventory, run shelf audits, and settle household udhaar cleanly — Free.",
    cardSummary:
      "Fast counter billing, item stock and rate adjustments, shelf audits, customer khata, daily expenses, and cash tracking.",
    snapshotTitle: "Kiryana & Retail — Daily Register",
    snapshotKpis: [
      { label: "Counter Sales", value: "Rs. 84,250", note: "42 receipts", tone: "positive" },
      { label: "Customer Khata", value: "Rs. 118,500", note: "14 open accounts", tone: "warning" },
      { label: "Daily Expenses", value: "Rs. 4,200", note: "Cash & bank", tone: "negative" },
    ],
    workflows: [
      {
        area: "Fast Counter POS",
        whatYouTrack: "Barcode scans, quick-pick staples, discounts, cash tender, and 80mm thermal receipts.",
        ledgerImpact: "Deducts stock on checkout and records Cash, Raast, or Udhaar automatically.",
      },
      {
        area: "Stock Adjustments",
        whatYouTrack: "Rate updates, spoilage, expired items, damaged packs, and opening stock fixes.",
        ledgerImpact: "Updates live sale rates and inventory counts with a clear audit note.",
      },
      {
        area: "Shelf Stock Audits",
        whatYouTrack: "Physical counter counts compared directly against system stock quantities.",
        ledgerImpact: "Calculates variance value in PKR before saving final shelf counts.",
      },
      {
        area: "Customer & Supplier Khata",
        whatYouTrack: "Household credit bills, partial recoveries, and supplier purchase payables.",
        ledgerImpact: "Every recovery or payment updates balances and the Money In / Out ledger.",
      },
      {
        area: "Daily Expenses & Cash",
        whatYouTrack: "Shop rent, electricity, transport, and petty cash payouts with optional notes.",
        ledgerImpact: "Subtracts payouts from Net Cash Flow in daily and monthly reports.",
      },
    ],
    highlights: [
      "Keyboard-driven POS billing with held bills and receipt editing",
      "Support for KG, gram, pack, box, and piece units",
      "Low-stock alerts before key household staples run out",
    ],
  },
  {
    slug: "medical",
    businessType: "MEDICAL",
    name: "Medical Store",
    shortNavSummary: "Batch & expiry dates, expiry returns, controlled log, and supplier khata.",
    headline: "Batch expiry tracking, distributor returns, and clean billing for Medical Stores.",
    heroSummary:
      "Track every medicine batch by expiry window and supplier, process distributor expiry return claims, keep controlled dispensing records, and run fast counter POS — Free.",
    cardSummary:
      "Batch and expiry tracking, distributor expiry returns, prescription/controlled dispensing logs, supplier khata, and daily billing.",
    snapshotTitle: "Medical Store — Batch & Counter Summary",
    snapshotKpis: [
      { label: "Expiring in 30d", value: "6 Batches", note: "Ready for return", tone: "warning" },
      { label: "Active Inventory", value: "412 Items", note: "Synced from batches", tone: "default" },
      { label: "Controlled Log", value: "19 Entries", note: "Verified this week", tone: "positive" },
    ],
    workflows: [
      {
        area: "Batches & Expiry Registry",
        whatYouTrack: "Batch numbers, salt/formula names, distributor vendor, purchase rate, MRP, and expiry dates.",
        ledgerImpact: "Adds received medicine stock directly into Inventory and posts supplier payables.",
      },
      {
        area: "Distributor Expiry Returns",
        whatYouTrack: "Near-expiry or expired strips returned to distributors with claim value and status.",
        ledgerImpact: "Subtracts returned quantities from both batch stock and live inventory.",
      },
      {
        area: "Controlled Dispensing Log",
        whatYouTrack: "Regulated prescription sales with patient name, CNIC, doctor name, and batch reference.",
        ledgerImpact: "Keeps an inspectable pharmacy dispensing trail linked to stock batches.",
      },
      {
        area: "Medical POS & Invoices",
        whatYouTrack: "Fast prescription checkout, item batch history lookup in Inventory, and customer invoices.",
        ledgerImpact: "Logs daily cash/bank sales and prevents out-of-stock dispensing.",
      },
      {
        area: "Supplier Khata & Expenses",
        whatYouTrack: "Distributor balances from batch intakes, partial payments, and pharmacy operating costs.",
        ledgerImpact: "Tracks every rupee paid out against distributor invoices.",
      },
    ],
    highlights: [
      "30-day and 90-day expiry warnings across every active batch",
      "Click any medicine in Inventory to inspect full batch intake history",
      "Direct supplier linkage and payment logging on batch entry",
    ],
  },
  {
    slug: "electronics",
    businessType: "ELECTRONICS",
    name: "Electronics",
    shortNavSummary: "IMEI serial lookup, warranties, installments, and repair job tickets.",
    headline: "IMEI tracking, customer installments, and repair tickets for Electronics.",
    heroSummary:
      "Record phone and appliance IMEI serials, manage monthly installment schedules with CNIC records, log warranty and paid repairs, and balance daily cash — Free.",
    cardSummary:
      "IMEI/serial lookup, warranty tracking, installment schedules, repair job tickets, and customer balances.",
    snapshotTitle: "Electronics — Serial & Installment Desk",
    snapshotKpis: [
      { label: "IMEIs in Stock", value: "78 Units", note: "Serialized registry", tone: "default" },
      { label: "Active Installments", value: "26 Plans", note: "Monthly due tracked", tone: "positive" },
      { label: "Open Repair Jobs", value: "9 Tickets", note: "3 under warranty", tone: "warning" },
    ],
    workflows: [
      {
        area: "IMEI & Serial Registry",
        whatYouTrack: "Primary and secondary IMEI numbers, brand/model, warranty months, and sold status.",
        ledgerImpact: "Links unit-level stock, warranty end dates, and sale records accurately.",
      },
      {
        area: "Installment Schedules",
        whatYouTrack: "Buyer CNIC, guarantor details, down payment, markup, tenure, and monthly due dates.",
        ledgerImpact: "Records each installment receipt into the Transaction ledger and lowers remaining due.",
      },
      {
        area: "Repairs & Warranty Desk",
        whatYouTrack: "Walk-in repair tickets, fault summaries, device IMEI, warranty vs. paid repair charges.",
        ledgerImpact: "Posts collected repair revenue directly into daily Money In totals.",
      },
      {
        area: "Sales POS & Invoices",
        whatYouTrack: "Counter sales, dealer/corporate invoices, split payments, and printable A4 bills.",
        ledgerImpact: "Maintains clean cash, Raast, wallet, and customer credit balances.",
      },
      {
        area: "Purchases & Supplier Accounts",
        whatYouTrack: "Distributor stock bills, partial vendor settlements, and shop expenses.",
        ledgerImpact: "Tracks payables owed to mobile and appliance distributors.",
      },
    ],
    highlights: [
      "Unit-by-unit IMEI and warranty lookup for customer claims",
      "Clean installment balance tracking without spreadsheets",
      "Unified Money In / Money Out ledger across POS, repairs, and EMIs",
    ],
  },
  {
    slug: "wholesale",
    businessType: "WHOLESALE",
    name: "Wholesale",
    shortNavSummary: "Godown transfers, B2B invoices, route recovery, and dispatch challans.",
    headline: "Godowns, route recovery, and B2B dispatch for Wholesale dealers.",
    heroSummary:
      "Track stock across godowns and delivery vans, issue credit invoices to retailers, record salesman route recoveries against credit limits, and manage challans — Free.",
    cardSummary:
      "Godown stock and transfers, B2B invoices, route and salesman recovery, dispatch challans/returns, and credit limits.",
    snapshotTitle: "Wholesale — Dispatch & Recovery Desk",
    snapshotKpis: [
      { label: "Dispatched Today", value: "14 Challans", note: "3 market routes", tone: "default" },
      { label: "Route Recovery", value: "Rs. 245,000", note: "Cash & Raast", tone: "positive" },
      { label: "Market Receivable", value: "Rs. 690,000", note: "Within credit limit", tone: "warning" },
    ],
    workflows: [
      {
        area: "Godowns & Stock Transfers",
        whatYouTrack: "Main warehouse locations, sub-godowns, and inter-godown or sales-van transfers.",
        ledgerImpact: "Keeps centralized inventory accurate as stock moves between storage points.",
      },
      {
        area: "Routes & Recovery Tracking",
        whatYouTrack: "Assigned salesmen, market visit days, retailer credit limits, and due balances.",
        ledgerImpact: "Posts collected market recoveries into Party Khata and Money In transactions.",
      },
      {
        area: "Dispatch Challans & Returns",
        whatYouTrack: "Gate passes, driver/vehicle details, packed/delivered status, and sales return credits.",
        ledgerImpact: "Creates clear dispatch records and logs returned stock value.",
      },
      {
        area: "B2B Credit Invoices",
        whatYouTrack: "Bulk rate invoices, partial advance payments, overdue tracking, and printable A4 bills.",
        ledgerImpact: "Updates retailer receivables and daily gross sales metrics atomically.",
      },
      {
        area: "Supplier Purchases & Expenses",
        whatYouTrack: "Factory/mill purchase bills, freight costs, godown rent, and vendor settlements.",
        ledgerImpact: "Reflects true net cash flow and wholesale profit margins in Reports.",
      },
    ],
    highlights: [
      "Monitor retailer dues against route credit limits before dispatch",
      "Separate godown transfer logs without duplicating inventory items",
      "Instant CSV export for invoices, ledger transactions, and P&L reports",
    ],
  },
  {
    slug: "real-estate",
    businessType: "REAL_ESTATE",
    name: "Real Estate & Rent",
    shortNavSummary: "Property units, rent & meter bills, property purchases, and tenant records.",
    headline: "Properties, rent billing, and buyer or seller accounts for Real Estate.",
    heroSummary:
      "Manage plots, shops, apartments, and houses alongside Buyer/Tenant and Seller accounts, monthly rent with sub-meter readings, property purchases, and invoices — Free.",
    cardSummary:
      "Property units, monthly rent and utility meter billing, property purchase intake, invoices, and buyer/tenant & seller accounts.",
    snapshotTitle: "Real Estate — Portfolio & Rent Register",
    snapshotKpis: [
      { label: "Active Units", value: "38 Properties", note: "24 rented • 14 available", tone: "default" },
      { label: "Rent Collected", value: "Rs. 412,000", note: "This billing cycle", tone: "positive" },
      { label: "Rent & Meter Due", value: "Rs. 64,500", note: "4 pending bills", tone: "warning" },
    ],
    workflows: [
      {
        area: "Property Registry & Detail View",
        whatYouTrack: "Projects/plazas, unit/plot numbers, size, occupancy status, rent/sale price, and linked accounts.",
        ledgerImpact: "Connects every property unit to its Buyer/Tenant, Seller, and live due balance.",
      },
      {
        area: "Rent & Sub-Meter Billing",
        whatYouTrack: "Monthly rent, previous/current electricity meter readings, gas charges, and maintenance fees.",
        ledgerImpact: "Tracks unpaid/partial bills and posts rent collections to the Transaction ledger.",
      },
      {
        area: "Property Purchases (From Sellers)",
        whatYouTrack: "New plot/building acquisitions from Seller accounts with paid vs. payable amounts.",
        ledgerImpact: "Automatically adds purchased units to Properties and logs Seller payables.",
      },
      {
        area: "Property Invoices (Rent / Installment / Sale)",
        whatYouTrack: "Billing directly against selected Property Units for rent, installments, or full property sales.",
        ledgerImpact: "Syncs buyer/tenant receivables, unit occupancy, and printable A4 property invoices.",
      },
      {
        area: "Buyer/Tenant & Seller Accounts",
        whatYouTrack: "Dedicated Buyer/Tenant receivable balances and Seller payable accounts with filter by type.",
        ledgerImpact: "Keeps property cash inflows, seller payouts, and agency expenses organized.",
      },
    ],
    highlights: [
      "Dedicated Property detail view showing linked rent bills and ledger status",
      "Buy from a Seller and auto-register the unit in Properties",
      "Clear Money In / Money Out tracking for agencies, builders, and landlords",
    ],
  },
] as const;

export const PUBLIC_BUSINESS_BY_SLUG: Record<BusinessSlug, PublicBusinessDefinition> = {
  kiryana: PUBLIC_BUSINESSES[0],
  medical: PUBLIC_BUSINESSES[1],
  electronics: PUBLIC_BUSINESSES[2],
  wholesale: PUBLIC_BUSINESSES[3],
  "real-estate": PUBLIC_BUSINESSES[4],
};
