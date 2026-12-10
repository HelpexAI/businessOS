import { NextResponse } from "next/server";
import {
  isWorkspaceAccessError,
  requireWorkspaceAccess,
  workspaceErrorResponse,
  type WorkspaceAccessContext,
} from "@/lib/guards/workspaceGuard";

export async function withWorkspaceApi(
  workspaceId: string,
  requiredTab: string | undefined,
  handler: (ctx: WorkspaceAccessContext) => Promise<NextResponse>
): Promise<NextResponse> {
  try {
    const ctx = await requireWorkspaceAccess(workspaceId, requiredTab, {
      mode: "api",
    });
    return await handler(ctx);
  } catch (err) {
    if (isWorkspaceAccessError(err)) {
      return workspaceErrorResponse(err);
    }
    const message =
      err instanceof Error ? err.message : "Unexpected server error.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
