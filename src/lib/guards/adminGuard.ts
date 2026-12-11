import { NextResponse } from "next/server";
import { redirect } from "next/navigation";
import { getSession, type SessionPayload } from "@/lib/auth/session";
import { getDbClient, type DbClient } from "@/lib/db/getDbClient";

export class AdminAccessError extends Error {
  status: 401 | 403;

  constructor(status: 401 | 403, message: string) {
    super(message);
    this.status = status;
  }
}

export function isAdminAccessError(err: unknown): err is AdminAccessError {
  return err instanceof AdminAccessError;
}

export function adminErrorResponse(err: AdminAccessError): NextResponse {
  return NextResponse.json({ error: err.message }, { status: err.status });
}

function isAllowlistedAdminEmail(email: string): boolean {
  const raw = process.env.PLATFORM_ADMIN_EMAILS ?? "";
  if (!raw.trim()) return false;
  const allowlist = raw
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return allowlist.includes(email.toLowerCase());
}

export interface PlatformAdminContext {
  session: SessionPayload;
  db: DbClient;
  role: "PLATFORM_ADMIN";
}

export async function getOptionalPlatformAdmin(): Promise<PlatformAdminContext | null> {
  const session = await getSession();
  if (!session) {
    return null;
  }

  const db = getDbClient();
  const user = await db.user.findUnique({
    where: { id: session.sub },
    select: {
      id: true,
      email: true,
      username: true,
      fullName: true,
      isActive: true,
      isSuperAdmin: true,
    },
  });

  const authorized =
    Boolean(user?.isActive) &&
    (Boolean(user?.isSuperAdmin) || isAllowlistedAdminEmail(session.email));

  if (!authorized || !user) {
    return null;
  }

  return {
    session: {
      sub: user.id,
      email: user.email,
      username: user.username,
      fullName: user.fullName,
      isSuperAdmin: user.isSuperAdmin,
    },
    db,
    role: "PLATFORM_ADMIN",
  };
}

/**
 * Verifies the active session belongs to an active, verified platform admin
 * (`User.isSuperAdmin === true` or allowlisted via `PLATFORM_ADMIN_EMAILS`).
 * Redirects unauthenticated or non-admin callers to `/admin` (the admin sign-in portal).
 */
export async function requirePlatformAdmin(
  options: { mode?: "page" | "api" } = {}
): Promise<PlatformAdminContext> {
  const mode = options.mode ?? "page";
  const session = await getSession();

  if (!session) {
    if (mode === "api") {
      throw new AdminAccessError(401, "Platform admin authentication required.");
    }
    redirect("/admin");
  }

  const context = await getOptionalPlatformAdmin();
  if (!context) {
    if (mode === "api") {
      throw new AdminAccessError(403, "Platform admin privileges required.");
    }
    redirect("/admin");
  }

  return context;
}
