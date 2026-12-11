import { NextResponse } from "next/server";
import { z } from "zod";
import { verifyPassword } from "@/lib/auth/password";
import { setSessionCookie } from "@/lib/auth/session";
import { getUserWorkspaces } from "@/lib/auth/workspaces";
import { getDbClient } from "@/lib/db/getDbClient";

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email address."),
  password: z.string().min(1, "Password is required."),
  keepSignedIn: z.boolean().optional().default(false),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = loginSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Validation failed.",
          fieldErrors: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const { email, password, keepSignedIn } = parsed.data;
    const db = getDbClient();

    const user = await db.user.findUnique({
      where: { email },
      select: {
        id: true,
        email: true,
        fullName: true,
        passwordHash: true,
        isSuperAdmin: true,
        isActive: true,
      },
    });

    if (!user || !user.isActive) {
      return NextResponse.json(
        { error: "Invalid email or password." },
        { status: 401 }
      );
    }

    const valid = await verifyPassword(password, user.passwordHash);
    if (!valid) {
      return NextResponse.json(
        { error: "Invalid email or password." },
        { status: 401 }
      );
    }

    const workspaces = await getUserWorkspaces(user.id);
    if (user.isSuperAdmin && workspaces.length === 0) {
      return NextResponse.json(
        { error: "Platform admin login has moved to /admin using username and password." },
        { status: 403 }
      );
    }

    await setSessionCookie(
      {
        sub: user.id,
        email: user.email,
        username: null,
        fullName: user.fullName,
        isSuperAdmin: user.isSuperAdmin,
      },
      keepSignedIn
    );

    return NextResponse.json({
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        isSuperAdmin: user.isSuperAdmin,
      },
      workspaces,
    });
  } catch (error) {
    console.error("POST /api/auth/login error:", error);
    return NextResponse.json(
      { error: "Unable to sign in. Ensure PostgreSQL is running and migrated." },
      { status: 500 }
    );
  }
}
