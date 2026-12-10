import { Pool } from "pg";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient, BusinessType } from "@/generated/prisma/client";

type DbClientRegistry = Partial<Record<BusinessType | "SHARED", PrismaClient>>;

const globalForPrisma = globalThis as unknown as {
  __businessOsDbClients?: DbClientRegistry;
  __businessOsPgPools?: Record<string, Pool>;
};

const ENV_VAR_BY_BUSINESS_TYPE: Record<BusinessType, string> = {
  KIRYANA: "DATABASE_URL_KIRYANA",
  MEDICAL: "DATABASE_URL_MEDICAL",
  ELECTRONICS: "DATABASE_URL_ELECTRONICS",
  WHOLESALE: "DATABASE_URL_WHOLESALE",
  REAL_ESTATE: "DATABASE_URL_REAL_ESTATE",
};

function createPrismaClient(connectionString: string): PrismaClient {
  const pools = (globalForPrisma.__businessOsPgPools ??= {});
  if (!pools[connectionString]) {
    pools[connectionString] = new Pool({ connectionString });
  }
  const adapter = new PrismaPg(pools[connectionString]);
  return new PrismaClient({ adapter });
}

function resolveConnectionString(businessType?: BusinessType): string {
  if (businessType) {
    const verticalEnv = process.env[ENV_VAR_BY_BUSINESS_TYPE[businessType]];
    if (verticalEnv && verticalEnv.trim().length > 0) {
      return verticalEnv;
    }
  }
  const sharedUrl = process.env.DATABASE_URL;
  if (!sharedUrl) {
    throw new Error(
      "DATABASE_URL is not configured. Set DATABASE_URL in .env before calling getDbClient()."
    );
  }
  return sharedUrl;
}

/**
 * Centralized database client resolver.
 *
 * Currently returns the shared single-DB Prisma singleton when vertical-specific
 * connection strings are unset. When any BusinessType outgrows the shared database,
 * set `DATABASE_URL_<VERTICAL>` (e.g. `DATABASE_URL_MEDICAL`) to route that vertical
 * to its own isolated PostgreSQL instance without modifying application queries.
 */
export function getDbClient(businessType?: BusinessType): PrismaClient {
  const registry = (globalForPrisma.__businessOsDbClients ??= {});
  const key: BusinessType | "SHARED" =
    businessType && process.env[ENV_VAR_BY_BUSINESS_TYPE[businessType]]
      ? businessType
      : "SHARED";

  const existing = registry[key];
  if (existing) {
    return existing;
  }

  const client = createPrismaClient(resolveConnectionString(businessType));
  if (process.env.NODE_ENV !== "production") {
    registry[key] = client;
  }
  return client;
}

export type DbClient = PrismaClient;
