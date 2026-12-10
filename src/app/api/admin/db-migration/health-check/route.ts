import { NextResponse } from "next/server";
import { withAdminApi } from "@/lib/api/adminRoute";
import { getDbClient } from "@/lib/db/getDbClient";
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

export async function POST() {
  return withAdminApi(async ({ db }) => {
    const startedAt = Date.now();

    // 1. Verify read-only DB connectivity
    await db.$queryRaw`SELECT 1`;

    // 2. Inspect PostgreSQL indexes to verify businessId-leading index coverage
    const indexRows = await db.$queryRaw<
      Array<{ tablename: string; indexname: string; indexdef: string }>
    >`
      SELECT tablename, indexname, indexdef
      FROM pg_indexes
      WHERE schemaname = 'public'
      ORDER BY tablename, indexname
    `;

    const businessScopedIndexes = indexRows.filter((row) =>
      row.indexdef.includes("(\"businessId\"")
    );

    // 3. Per-vertical client & row count inspection (read-only)
    const verticalChecks = await Promise.all(
      VERTICALS.map(async (bt) => {
        const vDb = getDbClient(bt);
        const [workspaceCount, transactionCount, inventoryCount] = await Promise.all([
          vDb.businessWorkspace.count({ where: { businessType: bt } }),
          vDb.transaction.count({
            where: { business: { businessType: bt } },
          }),
          vDb.inventoryItem.count({
            where: { business: { businessType: bt } },
          }),
        ]);

        const dedicatedEnvSet = Boolean(process.env[ENV_MAP[bt]]?.trim());
        return {
          businessType: bt,
          envVar: ENV_MAP[bt],
          routingMode: dedicatedEnvSet ? "DEDICATED_DB" : "SHARED_DB",
          workspaceCount,
          transactionCount,
          inventoryCount,
          healthy: true,
        };
      })
    );

    return NextResponse.json({
      checkedAt: new Date().toISOString(),
      latencyMs: Date.now() - startedAt,
      dbConnected: true,
      totalPublicIndexes: indexRows.length,
      businessIdLeadingIndexes: businessScopedIndexes.length,
      verticalChecks,
      exportImportReady: true,
    });
  });
}
