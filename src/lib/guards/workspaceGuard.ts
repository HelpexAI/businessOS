import { NextResponse } from "next/server";
import { redirect } from "next/navigation";
import type { BusinessType, StaffRole, SubscriptionStatus } from "@/generated/prisma/enums";
import { getSession, type SessionPayload } from "@/lib/auth/session";
import { getDbClient, type DbClient } from "@/lib/db/getDbClient";
import {
  getWorkspaceTabs,
  type WorkspaceTabDefinition,
} from "@/lib/navigation/workspaceTabs";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface GuardedWorkspace {
  id: string;
  ownerId: string;
  name: string;
  slug: string;
  businessType: BusinessType;
  phone: string | null;
  city: string | null;
  monthlyPricePkr: number;
  trialEndsAt: Date;
  subscriptionStatus: SubscriptionStatus;
  disabledTabs: string[];
  receiptFooter: string | null;
}

export interface WorkspaceAccessContext {
  session: SessionPayload;
  workspace: GuardedWorkspace;
  db: DbClient;
  role: StaffRole;
  allowedTabs: WorkspaceTabDefinition[];
}

export class WorkspaceAccessError extends Error {
  status: 401 | 403 | 404;

  constructor(status: 401 | 403 | 404, message: string) {
    super(message);
    this.status = status;
  }
}

export function isWorkspaceAccessError(err: unknown): err is WorkspaceAccessError {
  return err instanceof WorkspaceAccessError;
}

export function workspaceErrorResponse(err: WorkspaceAccessError): NextResponse {
  return NextResponse.json({ error: err.message }, { status: err.status });
}

/**
 * Reusable server helper enforcing strict multi-tenant workspace isolation and tab access:
 * 1. Verifies authenticated session
 * 2. Confirms active ownership or staff membership on `workspaceId`
 * 3. Resolves the vertical DB client via `getDbClient(workspace.businessType)`
 * 4. Checks `requiredTab` against BusinessType tabs and admin `disabledTabs` overrides
 *
 * In `"page"` mode (default), redirects unauthorized callers to `/login` (or dashboard if tab disallowed).
 * In `"api"` mode, throws `WorkspaceAccessError` (401/403) for clean HTTP responses.
 */
export async function requireWorkspaceAccess(
  workspaceId: string,
  requiredTab?: string,
  options: { mode?: "page" | "api" } = {}
): Promise<WorkspaceAccessContext> {
  const mode = options.mode ?? "page";
  const session = await getSession();

  if (!session) {
    if (mode === "api") {
      throw new WorkspaceAccessError(401, "Authentication required.");
    }
    redirect("/login");
  }

  if (!UUID_REGEX.test(workspaceId)) {
    if (mode === "api") {
      throw new WorkspaceAccessError(403, "Invalid or unauthorized workspace.");
    }
    redirect("/login");
  }

  const metaDb = getDbClient();
  const workspaceRecord = await metaDb.businessWorkspace.findFirst({
    where: {
      id: workspaceId,
      ...(session.isSuperAdmin
        ? {}
        : {
            OR: [
              { ownerId: session.sub },
              {
                staff: {
                  some: {
                    userId: session.sub,
                    isActive: true,
                  },
                },
              },
            ],
          }),
    },
    include: {
      staff: {
        where: {
          userId: session.sub,
          isActive: true,
        },
        select: {
          role: true,
        },
      },
    },
  });

  if (!workspaceRecord) {
    if (mode === "api") {
      throw new WorkspaceAccessError(403, "Workspace access denied.");
    }
    redirect("/login");
  }

  const role: StaffRole =
    workspaceRecord.ownerId === session.sub || session.isSuperAdmin
      ? "OWNER"
      : (workspaceRecord.staff[0]?.role ?? "CASHIER");

  const typeConfig = await metaDb.businessTypeTabConfig.findUnique({
    where: { businessType: workspaceRecord.businessType },
  });
  if (typeConfig?.isSuspended) {
    if (mode === "api") {
      throw new WorkspaceAccessError(
        403,
        "This business type is currently suspended."
      );
    }
    redirect("/login");
  }
  const verticalDisabled = typeConfig?.disabledTabs ?? [];
  const mergedDisabledTabs = Array.from(
    new Set([...workspaceRecord.disabledTabs, ...verticalDisabled])
  );

  const allowedTabs = getWorkspaceTabs(
    workspaceRecord.businessType,
    mergedDisabledTabs
  );

  if (requiredTab) {
    const isTabAllowed = allowedTabs.some(
      (tab) => tab.id === requiredTab || tab.segment === requiredTab
    );
    if (!isTabAllowed) {
      if (mode === "api") {
        throw new WorkspaceAccessError(
          403,
          `Tab "${requiredTab}" is not enabled for this workspace.`
        );
      }
      redirect(`/${workspaceRecord.id}/dashboard`);
    }
  }

  const db = getDbClient(workspaceRecord.businessType);

  return {
    session,
    workspace: {
      id: workspaceRecord.id,
      ownerId: workspaceRecord.ownerId,
      name: workspaceRecord.name,
      slug: workspaceRecord.slug,
      businessType: workspaceRecord.businessType,
      phone: workspaceRecord.phone,
      city: workspaceRecord.city,
      monthlyPricePkr: workspaceRecord.monthlyPricePkr,
      trialEndsAt: workspaceRecord.trialEndsAt,
      subscriptionStatus: workspaceRecord.subscriptionStatus,
      disabledTabs: mergedDisabledTabs,
      receiptFooter: workspaceRecord.receiptFooter,
    },
    db,
    role,
    allowedTabs,
  };
}
