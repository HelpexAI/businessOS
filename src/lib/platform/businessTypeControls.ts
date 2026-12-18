import type { BusinessType } from "@/generated/prisma/enums";
import { getDbClient } from "@/lib/db/getDbClient";
import {
  PUBLIC_BUSINESSES,
  type PublicBusinessDefinition,
} from "@/lib/public/businesses";

export const ALL_BUSINESS_TYPES: readonly BusinessType[] = [
  "KIRYANA",
  "MEDICAL",
  "ELECTRONICS",
  "WHOLESALE",
  "REAL_ESTATE",
] as const;

export async function getSuspendedBusinessTypes(): Promise<Set<BusinessType>> {
  try {
    const db = getDbClient();
    const suspendedRows = await db.businessTypeTabConfig.findMany({
      where: { isSuspended: true },
      select: { businessType: true },
    });
    return new Set(suspendedRows.map((r) => r.businessType));
  } catch (err) {
    console.error("getSuspendedBusinessTypes fallback:", err);
    return new Set<BusinessType>();
  }
}

export async function isBusinessTypeSuspended(
  businessType: BusinessType
): Promise<boolean> {
  try {
    const db = getDbClient();
    const cfg = await db.businessTypeTabConfig.findUnique({
      where: { businessType },
      select: { isSuspended: true },
    });
    return Boolean(cfg?.isSuspended);
  } catch (err) {
    console.error("isBusinessTypeSuspended fallback:", err);
    return false;
  }
}

export async function getActiveBusinessTypes(): Promise<BusinessType[]> {
  const suspended = await getSuspendedBusinessTypes();
  return ALL_BUSINESS_TYPES.filter((bt) => !suspended.has(bt));
}

export async function getActivePublicBusinesses(): Promise<PublicBusinessDefinition[]> {
  const suspended = await getSuspendedBusinessTypes();
  return PUBLIC_BUSINESSES.filter((b) => !suspended.has(b.businessType));
}
