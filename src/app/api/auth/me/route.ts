import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth/session";
import { getUserWorkspaces } from "@/lib/auth/workspaces";

export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ user: null, workspaces: [] });
  }

  try {
    const workspaces = await getUserWorkspaces(session.sub);
    return NextResponse.json({
      user: {
        id: session.sub,
        email: session.email,
        fullName: session.fullName,
        isSuperAdmin: session.isSuperAdmin,
      },
      workspaces,
    });
  } catch (error) {
    console.error("GET /api/auth/me error:", error);
    return NextResponse.json({ user: null, workspaces: [] });
  }
}
