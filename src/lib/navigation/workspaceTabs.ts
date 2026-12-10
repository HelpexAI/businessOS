import type { BusinessType } from "@/generated/prisma/enums";

export type WorkspaceTabIcon =
  | "layout-dashboard"
  | "shopping-cart"
  | "file-text"
  | "arrow-left-right"
  | "package"
  | "users"
  | "truck"
  | "receipt"
  | "clipboard-check"
  | "flask-conical"
  | "shield-alert"
  | "warehouse"
  | "route"
  | "smartphone"
  | "calendar-clock"
  | "wrench"
  | "building-2"
  | "gauge"
  | "landmark"
  | "badge-percent"
  | "bar-chart-3"
  | "settings"
  | "sliders"
  | "rotate-ccw"
  | "user-cog";

export interface WorkspaceTabDefinition {
  id: string;
  label: string;
  segment: string;
  icon: WorkspaceTabIcon;
  businessTypes: readonly BusinessType[];
  group: "core" | "vertical" | "system";
}

export interface BusinessTypeMeta {
  type: BusinessType;
  label: string;
  shortLabel: string;
  monthlyPricePkr: 2000 | 3000 | 4500;
  tagline: string;
  verticalModules: string[];
}

export const BUSINESS_TYPE_META: Record<BusinessType, BusinessTypeMeta> = {
  KIRYANA: {
    type: "KIRYANA",
    label: "Kiryana & Retail",
    shortLabel: "Kiryana",
    monthlyPricePkr: 2000,
    tagline: "Fast barcode POS, loose-weight items, customer Udhaar/Khata, and stock audits.",
    verticalModules: ["StockAdjustment", "StockAudit"],
  },
  MEDICAL: {
    type: "MEDICAL",
    label: "Medical Store",
    shortLabel: "Medical",
    monthlyPricePkr: 3000,
    tagline: "Batch/expiry tracking, distributor expiry returns, and controlled dispensing logs.",
    verticalModules: ["MedicineBatch", "ExpiryReturn", "ControlledDispensingLog"],
  },
  ELECTRONICS: {
    type: "ELECTRONICS",
    label: "Electronics",
    shortLabel: "Electronics",
    monthlyPricePkr: 3000,
    tagline: "IMEI/serial tracking, monthly installment plans, and warranty repair tickets.",
    verticalModules: ["DeviceSerial", "InstallmentPlan", "RepairTicket"],
  },
  WHOLESALE: {
    type: "WHOLESALE",
    label: "Wholesale Dealer",
    shortLabel: "Wholesale",
    monthlyPricePkr: 4500,
    tagline: "Multi-godown transfers, route coverage, bulk invoicing, and dispatch challans.",
    verticalModules: ["Godown", "StockTransfer", "SalesRoute", "DispatchChallan"],
  },
  REAL_ESTATE: {
    type: "REAL_ESTATE",
    label: "Real Estate & Rent",
    shortLabel: "Real Estate",
    monthlyPricePkr: 4500,
    tagline: "Unit registry, monthly rent & utility meter billing, plot installments, and commissions.",
    verticalModules: ["PropertyUnit", "RentMeterBill", "PropertyInstallment", "AgentCommission"],
  },
};

export const MONTHLY_PRICE_BY_BUSINESS_TYPE: Record<BusinessType, 2000 | 3000 | 4500> = {
  KIRYANA: 2000,
  MEDICAL: 3000,
  ELECTRONICS: 3000,
  WHOLESALE: 4500,
  REAL_ESTATE: 4500,
};

export const TRIAL_DAYS = 60;

export function getMonthlyPricePkr(businessType: BusinessType): 2000 | 3000 | 4500 {
  return MONTHLY_PRICE_BY_BUSINESS_TYPE[businessType];
}

export const ALL_WORKSPACE_TABS: readonly WorkspaceTabDefinition[] = [
  {
    id: "dashboard",
    label: "Dashboard",
    segment: "dashboard",
    icon: "layout-dashboard",
    businessTypes: ["KIRYANA", "MEDICAL", "ELECTRONICS", "WHOLESALE", "REAL_ESTATE"],
    group: "core",
  },
  {
    id: "inventory",
    label: "Inventory",
    segment: "inventory",
    icon: "package",
    businessTypes: ["KIRYANA", "MEDICAL", "WHOLESALE"],
    group: "core",
  },
  {
    id: "pos",
    label: "Sales POS",
    segment: "pos",
    icon: "shopping-cart",
    businessTypes: ["KIRYANA", "MEDICAL", "ELECTRONICS", "WHOLESALE"],
    group: "core",
  },
  {
    id: "invoices",
    label: "Invoices",
    segment: "invoices",
    icon: "file-text",
    businessTypes: ["KIRYANA", "MEDICAL", "ELECTRONICS", "WHOLESALE", "REAL_ESTATE"],
    group: "core",
  },

  // --- Kiryana Vertical Tabs ---
  {
    id: "adjustments",
    label: "Stock Adjustments",
    segment: "adjustments",
    icon: "sliders",
    businessTypes: ["KIRYANA"],
    group: "vertical",
  },
  {
    id: "audit",
    label: "Stock Audit",
    segment: "audit",
    icon: "clipboard-check",
    businessTypes: ["KIRYANA"],
    group: "vertical",
  },

  // --- Medical Vertical Tabs ---
  {
    id: "batches",
    label: "Batches",
    segment: "batches",
    icon: "flask-conical",
    businessTypes: ["MEDICAL"],
    group: "vertical",
  },
  {
    id: "expiry-returns",
    label: "Expiry Returns",
    segment: "expiry-returns",
    icon: "rotate-ccw",
    businessTypes: ["MEDICAL"],
    group: "vertical",
  },
  {
    id: "controlled-log",
    label: "Controlled Log",
    segment: "controlled-log",
    icon: "shield-alert",
    businessTypes: ["MEDICAL"],
    group: "vertical",
  },

  // --- Electronics Vertical Tabs ---
  {
    id: "imei",
    label: "IMEI & Serials",
    segment: "imei",
    icon: "smartphone",
    businessTypes: ["ELECTRONICS"],
    group: "vertical",
  },
  {
    id: "installments",
    label: "Installments",
    segment: "installments",
    icon: "calendar-clock",
    businessTypes: ["ELECTRONICS"],
    group: "vertical",
  },
  {
    id: "repairs",
    label: "Repairs & Warranty",
    segment: "repairs",
    icon: "wrench",
    businessTypes: ["ELECTRONICS"],
    group: "vertical",
  },

  // --- Wholesale Vertical Tabs ---
  {
    id: "godowns",
    label: "Godowns & Transfers",
    segment: "godowns",
    icon: "warehouse",
    businessTypes: ["WHOLESALE"],
    group: "vertical",
  },
  {
    id: "routes",
    label: "Routes & Recovery",
    segment: "routes",
    icon: "route",
    businessTypes: ["WHOLESALE"],
    group: "vertical",
  },
  {
    id: "dispatch",
    label: "Dispatch & Returns",
    segment: "dispatch",
    icon: "truck",
    businessTypes: ["WHOLESALE"],
    group: "vertical",
  },

  // --- Real Estate Vertical Tabs ---
  {
    id: "properties",
    label: "Properties",
    segment: "properties",
    icon: "building-2",
    businessTypes: ["REAL_ESTATE"],
    group: "vertical",
  },
  {
    id: "rent-meters",
    label: "Rent & Meters",
    segment: "rent-meters",
    icon: "gauge",
    businessTypes: ["REAL_ESTATE"],
    group: "vertical",
  },
  {
    id: "property-installments",
    label: "Installments & Files",
    segment: "property-installments",
    icon: "landmark",
    businessTypes: [],
    group: "vertical",
  },
  {
    id: "tenants-agents",
    label: "Tenants & Agents",
    segment: "tenants-agents",
    icon: "badge-percent",
    businessTypes: [],
    group: "vertical",
  },

  // --- Shared Financial & Ledger Tabs ---
  {
    id: "purchases",
    label: "Purchases",
    segment: "purchases",
    icon: "truck",
    businessTypes: ["KIRYANA", "ELECTRONICS", "WHOLESALE", "REAL_ESTATE"],
    group: "core",
  },
  {
    id: "khata",
    label: "Accounts",
    segment: "khata",
    icon: "users",
    businessTypes: ["KIRYANA", "MEDICAL", "ELECTRONICS", "WHOLESALE", "REAL_ESTATE"],
    group: "core",
  },
  {
    id: "transactions",
    label: "Transactions",
    segment: "transactions",
    icon: "arrow-left-right",
    businessTypes: ["KIRYANA", "MEDICAL", "ELECTRONICS", "WHOLESALE", "REAL_ESTATE"],
    group: "core",
  },
  {
    id: "expenses",
    label: "Expenses",
    segment: "expenses",
    icon: "receipt",
    businessTypes: ["KIRYANA", "MEDICAL", "ELECTRONICS", "WHOLESALE", "REAL_ESTATE"],
    group: "core",
  },

  // --- System & Governance Tabs ---
  {
    id: "staff",
    label: "Staff",
    segment: "staff",
    icon: "user-cog",
    businessTypes: ["KIRYANA", "MEDICAL", "ELECTRONICS", "WHOLESALE", "REAL_ESTATE"],
    group: "system",
  },
  {
    id: "reports",
    label: "Reports",
    segment: "reports",
    icon: "bar-chart-3",
    businessTypes: ["KIRYANA", "MEDICAL", "ELECTRONICS", "WHOLESALE", "REAL_ESTATE"],
    group: "system",
  },
  {
    id: "settings",
    label: "Settings",
    segment: "settings",
    icon: "settings",
    businessTypes: ["KIRYANA", "MEDICAL", "ELECTRONICS", "WHOLESALE", "REAL_ESTATE"],
    group: "system",
  },
];

// Exact ordering per BusinessType matching the specification
const TAB_ORDER_BY_TYPE: Record<BusinessType, readonly string[]> = {
  KIRYANA: [
    "dashboard",
    "inventory",
    "pos",
    "invoices",
    "purchases",
    "khata",
    "transactions",
    "adjustments",
    "audit",
    "expenses",
    "staff",
    "reports",
    "settings",
  ],
  MEDICAL: [
    "dashboard",
    "inventory",
    "pos",
    "invoices",
    "batches",
    "expiry-returns",
    "controlled-log",
    "khata",
    "transactions",
    "expenses",
    "staff",
    "reports",
    "settings",
  ],
  ELECTRONICS: [
    "dashboard",
    "pos",
    "invoices",
    "imei",
    "installments",
    "repairs",
    "purchases",
    "khata",
    "transactions",
    "expenses",
    "staff",
    "reports",
    "settings",
  ],
  WHOLESALE: [
    "dashboard",
    "inventory",
    "pos",
    "invoices",
    "godowns",
    "routes",
    "dispatch",
    "purchases",
    "khata",
    "transactions",
    "expenses",
    "staff",
    "reports",
    "settings",
  ],
  REAL_ESTATE: [
    "dashboard",
    "properties",
    "rent-meters",
    "invoices",
    "purchases",
    "khata",
    "transactions",
    "expenses",
    "staff",
    "reports",
    "settings",
  ],
};

const TAB_BY_ID = new Map(ALL_WORKSPACE_TABS.map((t) => [t.id, t]));

/**
 * Returns sidebar tabs in exact order for the given BusinessType, filtering out any
 * tab IDs disabled by an admin override (`BusinessWorkspace.disabledTabs`).
 */
export function getWorkspaceTabs(
  businessType: BusinessType,
  disabledTabs: readonly string[] = []
): WorkspaceTabDefinition[] {
  const disabledSet = new Set(disabledTabs);
  const orderedIds = TAB_ORDER_BY_TYPE[businessType];
  const result: WorkspaceTabDefinition[] = [];

  for (const id of orderedIds) {
    if (disabledSet.has(id)) continue;
    const def = TAB_BY_ID.get(id);
    if (def && def.businessTypes.includes(businessType)) {
      result.push(def);
    }
  }
  return result;
}

/**
 * Returns all tabs normally enabled for a BusinessType (ignoring admin overrides),
 * useful for the Admin Panel's Tab Controls matrix.
 */
export function getDefaultTabsForBusinessType(
  businessType: BusinessType
): WorkspaceTabDefinition[] {
  return getWorkspaceTabs(businessType, []);
}
