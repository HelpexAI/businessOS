import { Suspense } from "react";
import {
  AdminDbMigrationClient,
  type VerticalDbRow,
} from "@/components/admin/AdminDbMigrationClient";
import { requirePlatformAdmin } from "@/lib/guards/adminGuard";
import { BUSINESS_TYPE_META } from "@/lib/navigation/workspaceTabs";
import type { BusinessType } from "@/generated/prisma/enums";

const VERTICALS: BusinessType[] = [
  "KIRYANA",
  "MEDICAL",
  "ELECTRONICS",
  "WHOLESALE",
  "REAL_ESTATE",
];

const ENV_MAP: Record<BusinessType, string> = {
  KIRYANA: "DATABASE_URL_KIRYANA",
  MEDICAL: "DATABASE_URL_MEDICAL",
  ELECTRONICS: "DATABASE_URL_ELECTRONICS",
  WHOLESALE: "DATABASE_URL_WHOLESALE",
  REAL_ESTATE: "DATABASE_URL_REAL_ESTATE",
};

async function AdminDbMigrationLoader() {
  const { db } = await requirePlatformAdmin();

  const rows: VerticalDbRow[] = await Promise.all(
    VERTICALS.map(async (bt) => {
      const [workspaceCount, transactionCount, inventoryCount] = await Promise.all([
        db.businessWorkspace.count({ where: { businessType: bt } }),
        db.transaction.count({ where: { business: { businessType: bt } } }),
        db.inventoryItem.count({ where: { business: { businessType: bt } } }),
      ]);

      return {
        businessType: bt,
        envVar: ENV_MAP[bt],
        routingMode: process.env[ENV_MAP[bt]]?.trim() ? "DEDICATED_DB" : "SHARED_DB",
        workspaceCount,
        transactionCount,
        inventoryCount,
        verticalModels: BUSINESS_TYPE_META[bt].verticalModules,
      };
    })
  );

  return <AdminDbMigrationClient initialRows={rows} />;
}

export default function AdminDbMigrationPage() {
  return (
    <Suspense
      fallback={
        <div className="rounded-[12px] border border-[var(--border-default)] bg-[var(--bg-card)] p-6 text-xs text-[var(--text-muted)]">
          Loading DB &amp; migration readiness...
        </div>
      }
    >
      <AdminDbMigrationLoader />
    </Suspense>
  );
}
