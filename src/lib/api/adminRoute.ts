import { NextResponse } from "next/server";
import {
  adminErrorResponse,
  isAdminAccessError,
  requirePlatformAdmin,
  type PlatformAdminContext,
} from "@/lib/guards/adminGuard";

export async function withAdminApi(
  handler: (ctx: PlatformAdminContext) => Promise<NextResponse>
): Promise<NextResponse> {
  try {
    const ctx = await requirePlatformAdmin({ mode: "api" });
    return await handler(ctx);
  } catch (err) {
    if (isAdminAccessError(err)) {
      return adminErrorResponse(err);
    }
    const message =
      err instanceof Error ? err.message : "Unexpected admin API error.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
