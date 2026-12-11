import { NextResponse } from "next/server";
import { z } from "zod";
import { verifyPassword } from "@/lib/auth/password";
import { setSessionCookie } from "@/lib/auth/session";
import { getDbClient } from "@/lib/db/getDbClient";

const adminLoginSchema = z.object({
  username: z.string().trim().toLowerCase().min(1, "Username is required."),
  password: z.string().min(1, "Password is required."),
  keepSignedIn: z.boolean().optional().default(false),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = adminLoginSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Validation failed.",
          fieldErrors: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const { username, password, keepSignedIn } = parsed.data;
    const db = getDbClient();

    const adminUser = await db.user.findFirst({
      where: {
        username,
        isSuperAdmin: true,
      },
      select: {
        id: true,
        email: true,
        username: true,
        fullName: true,
        passwordHash: true,
        isSuperAdmin: true,
        isActive: true,
      },
    });

    if (!adminUser || !adminUser.isActive) {
      return NextResponse.json(
        { error: "Invalid admin username or password." },
        { status: 401 }
      );
    }

    const valid = await verifyPassword(password, adminUser.passwordHash);
    if (!valid) {
      return NextResponse.json(
        { error: "Invalid admin username or password." },
        { status: 401 }
      );
    }

    await setSessionCookie(
      {
        sub: adminUser.id,
        email: adminUser.email,
        username: adminUser.username,
        fullName: adminUser.fullName,
        isSuperAdmin: true,
      },
      keepSignedIn
    );

    return NextResponse.json({
      admin: {
        id: adminUser.id,
        username: adminUser.username,
        email: adminUser.email,
        fullName: adminUser.fullName,
      },
    });
  } catch (error) {
    console.error("POST /api/admin/auth/login error:", error);
    return NextResponse.json(
      { error: "Unable to sign in to Admin Panel." },
      { status: 500 }
    );
  }
}
