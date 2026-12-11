import { NextResponse } from "next/server";
import { z } from "zod";
import {
  issueAndSendEmailOtp,
  OTP_EXPIRY_MINUTES,
  OTP_RESEND_COOLDOWN_SECONDS,
} from "@/lib/auth/otp";
import { getDbClient } from "@/lib/db/getDbClient";

const sendOtpSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email address."),
  purpose: z.enum(["SIGNUP", "PASSWORD_RESET"]),
  fullName: z.string().trim().optional(),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = sendOtpSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Validation failed.",
          fieldErrors: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const { email, purpose, fullName } = parsed.data;
    const db = getDbClient();

    if (purpose === "SIGNUP") {
      const existing = await db.user.findUnique({
        where: { email },
        select: { id: true },
      });
      if (existing) {
        return NextResponse.json(
          {
            error:
              "An account with this email already exists. Please sign in to add another business.",
          },
          { status: 409 }
        );
      }

      const sent = await issueAndSendEmailOtp({
        db,
        email,
        purpose: "SIGNUP",
        recipientName: fullName,
      });

      if (!sent.ok) {
        return NextResponse.json(
          { error: sent.error, retryAfterSeconds: sent.retryAfterSeconds },
          { status: sent.status }
        );
      }

      return NextResponse.json({
        ok: true,
        message: "Verification code sent to your email.",
        expiresInMinutes: sent.expiresInMinutes,
        cooldownSeconds: sent.cooldownSeconds,
      });
    }

    // PASSWORD_RESET: avoid exposing whether the email is registered
    const user = await db.user.findUnique({
      where: { email },
      select: {
        id: true,
        fullName: true,
        isActive: true,
        isSuperAdmin: true,
      },
    });

    if (!user || !user.isActive || user.isSuperAdmin) {
      return NextResponse.json({
        ok: true,
        message: "If an account exists for this email, a verification code has been sent.",
        expiresInMinutes: OTP_EXPIRY_MINUTES,
        cooldownSeconds: OTP_RESEND_COOLDOWN_SECONDS,
      });
    }

    const sent = await issueAndSendEmailOtp({
      db,
      email,
      purpose: "PASSWORD_RESET",
      recipientName: user.fullName,
    });

    if (!sent.ok) {
      return NextResponse.json(
        { error: sent.error, retryAfterSeconds: sent.retryAfterSeconds },
        { status: sent.status }
      );
    }

    return NextResponse.json({
      ok: true,
      message: "If an account exists for this email, a verification code has been sent.",
      expiresInMinutes: sent.expiresInMinutes,
      cooldownSeconds: sent.cooldownSeconds,
    });
  } catch (error) {
    console.error("POST /api/auth/send-otp error:", error);
    return NextResponse.json(
      { error: "Unable to send verification email right now." },
      { status: 500 }
    );
  }
}
