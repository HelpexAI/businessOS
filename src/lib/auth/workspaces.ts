import type { BusinessType, StaffRole, SubscriptionStatus } from "@/generated/prisma/enums";
import type { DbClient } from "@/lib/db/getDbClient";
import { getDbClient } from "@/lib/db/getDbClient";

export interface UserWorkspaceRecord {
  id: string;
  name: string;
  slug: string;
  businessType: BusinessType;
  city: string | null;
  phone: string | null;
  monthlyPricePkr: number;
  trialEndsAt: string;
  subscriptionStatus: SubscriptionStatus;
  disabledTabs: string[];
  role: StaffRole;
}

function computeTrialDaysLeft(trialEndsAt: Date): number {
  const diffMs = trialEndsAt.getTime() - Date.now();
  return Math.max(0, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));
}

export function getTrialDaysLeft(trialEndsAtIso: string): number {
  return computeTrialDaysLeft(new Date(trialEndsAtIso));
}

export async function getUserWorkspaces(userId: string): Promise<UserWorkspaceRecord[]> {
  const db = getDbClient();
  const suspendedConfigs = await db.businessTypeTabConfig.findMany({
    where: { isSuspended: true },
    select: { businessType: true },
  });
  const suspendedTypes = suspendedConfigs.map((c) => c.businessType);

  const rows = await db.businessWorkspace.findMany({
    where: {
      ...(suspendedTypes.length > 0
        ? { businessType: { notIn: suspendedTypes } }
        : {}),
      OR: [
        { ownerId: userId },
        {
          staff: {
            some: {
              userId,
              isActive: true,
            },
          },
        },
      ],
    },
    include: {
      staff: {
        where: {
          userId,
          isActive: true,
        },
        select: {
          role: true,
        },
      },
    },
    orderBy: {
      createdAt: "asc",
    },
  });

  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    slug: row.slug,
    businessType: row.businessType,
    city: row.city,
    phone: row.phone,
    monthlyPricePkr: row.monthlyPricePkr,
    trialEndsAt: row.trialEndsAt.toISOString(),
    subscriptionStatus: row.subscriptionStatus,
    disabledTabs: row.disabledTabs,
    role: row.ownerId === userId ? "OWNER" : (row.staff[0]?.role ?? "CASHIER"),
  }));
}

export function slugifyBusinessName(name: string): string {
  const base = name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  return base.length > 0 ? base : "workspace";
}

export async function generateUniqueSlug(
  db: Pick<DbClient, "businessWorkspace">,
  businessName: string
): Promise<string> {
  const base = slugifyBusinessName(businessName);
  const existing = await db.businessWorkspace.findUnique({
    where: { slug: base },
    select: { id: true },
  });
  if (!existing) {
    return base;
  }
  const suffix = Math.random().toString(36).slice(2, 7);
  return `${base}-${suffix}`;
}
