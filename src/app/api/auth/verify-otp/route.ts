import { NextResponse } from "next/server";
import { z } from "zod";
import { verifyEmailOtpCode } from "@/lib/auth/otp";
import { getDbClient } from "@/lib/db/getDbClient";

const verifyOtpSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email address."),
  purpose: z.enum(["SIGNUP", "PASSWORD_RESET"]),
  code: z
    .string()
    .trim()
    .regex(/^\d{6}$/, "Enter the 6-digit verification code."),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = verifyOtpSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Validation failed.",
          fieldErrors: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const { email, purpose, code } = parsed.data;
    const db = getDbClient();

    const result = await verifyEmailOtpCode({
      db,
      email,
      purpose,
      code,
    });

    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }

    return NextResponse.json({
      ok: true,
      verificationToken: result.verificationToken,
    });
  } catch (error) {
    console.error("POST /api/auth/verify-otp error:", error);
    return NextResponse.json(
      { error: "Unable to verify code right now." },
      { status: 500 }
    );
  }
}
