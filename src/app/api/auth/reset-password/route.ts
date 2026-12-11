import { NextResponse } from "next/server";
import { z } from "zod";
import { verifyOtpVerificationToken } from "@/lib/auth/otp";
import { hashPassword } from "@/lib/auth/password";
import { getDbClient } from "@/lib/db/getDbClient";

const resetPasswordSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email address."),
  verificationToken: z.string().min(1, "Verification token is required."),
  newPassword: z.string().min(6, "Password must be at least 6 characters."),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = resetPasswordSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Validation failed.",
          fieldErrors: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const { email, verificationToken, newPassword } = parsed.data;
    const validToken = await verifyOtpVerificationToken(
      verificationToken,
      email,
      "PASSWORD_RESET"
    );

    if (!validToken) {
      return NextResponse.json(
        { error: "Verification session expired. Please verify a new reset code." },
        { status: 403 }
      );
    }

    const db = getDbClient();
    const user = await db.user.findUnique({
      where: { email },
      select: {
        id: true,
        isActive: true,
        isSuperAdmin: true,
        emailVerifiedAt: true,
      },
    });

    if (!user || !user.isActive || user.isSuperAdmin) {
      return NextResponse.json(
        { error: "Account could not be reset." },
        { status: 404 }
      );
    }

    const passwordHash = await hashPassword(newPassword);

    await db.user.update({
      where: { id: user.id },
      data: {
        passwordHash,
        emailVerifiedAt: user.emailVerifiedAt ?? new Date(),
      },
    });

    return NextResponse.json({
      ok: true,
      message: "Password updated successfully. You can now sign in.",
    });
  } catch (error) {
    console.error("POST /api/auth/reset-password error:", error);
    return NextResponse.json(
      { error: "Unable to reset password right now." },
      { status: 500 }
    );
  }
}
