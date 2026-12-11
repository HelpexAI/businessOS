import crypto from "node:crypto";
import { SignJWT, jwtVerify } from "jose";
import type { DbClient } from "@/lib/db/getDbClient";
import { sendOtpEmail, type EmailOtpPurpose } from "@/lib/email/resend";

export const OTP_EXPIRY_MINUTES = 10;
export const OTP_RESEND_COOLDOWN_SECONDS = 45;
const OTP_MAX_ATTEMPTS = 5;

function getOtpSecretString(): string {
  const secret = process.env.SESSION_SECRET || process.env.AUTH_SECRET;
  if (secret && secret.length >= 16) {
    return secret;
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "SESSION_SECRET (or AUTH_SECRET) environment variable must be set in production."
    );
  }
  return "dev-businessos-fallback-secret-32chars";
}

function getOtpSigningKey(): Uint8Array {
  return new TextEncoder().encode(getOtpSecretString());
}

export function generateNumericOtp(): string {
  return crypto.randomInt(100000, 1000000).toString();
}

export function hashOtpCode(
  email: string,
  purpose: EmailOtpPurpose,
  code: string
): string {
  return crypto
    .createHmac("sha256", getOtpSecretString())
    .update(`${email.toLowerCase()}:${purpose}:${code}`)
    .digest("hex");
}

function verifyOtpHash(
  email: string,
  purpose: EmailOtpPurpose,
  code: string,
  expectedHash: string
): boolean {
  const actualHex = hashOtpCode(email, purpose, code);
  const actualBuf = Buffer.from(actualHex, "hex");
  const expectedBuf = Buffer.from(expectedHash, "hex");
  if (actualBuf.length !== expectedBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(actualBuf, expectedBuf);
}

export async function createOtpVerificationToken(
  email: string,
  purpose: EmailOtpPurpose
): Promise<string> {
  const normalizedEmail = email.trim().toLowerCase();
  const expiration = purpose === "SIGNUP" ? "30m" : "15m";

  return new SignJWT({
    email: normalizedEmail,
    purpose,
    typ: "email_otp_verified",
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(expiration)
    .sign(getOtpSigningKey());
}

export async function verifyOtpVerificationToken(
  token: string,
  email: string,
  purpose: EmailOtpPurpose
): Promise<boolean> {
  try {
    const { payload } = await jwtVerify(token, getOtpSigningKey(), {
      algorithms: ["HS256"],
    });
    return (
      payload.typ === "email_otp_verified" &&
      payload.purpose === purpose &&
      typeof payload.email === "string" &&
      payload.email.toLowerCase() === email.trim().toLowerCase()
    );
  } catch {
    return false;
  }
}

export async function issueAndSendEmailOtp(params: {
  db: DbClient;
  email: string;
  purpose: EmailOtpPurpose;
  recipientName?: string | null;
}): Promise<
  | { ok: true; expiresInMinutes: number; cooldownSeconds: number }
  | { ok: false; status: 429 | 502; error: string; retryAfterSeconds?: number }
> {
  const normalizedEmail = params.email.trim().toLowerCase();
  const cooldownCutoff = new Date(Date.now() - OTP_RESEND_COOLDOWN_SECONDS * 1000);

  const recent = await params.db.emailOtp.findFirst({
    where: {
      email: normalizedEmail,
      purpose: params.purpose,
      createdAt: { gt: cooldownCutoff },
    },
    orderBy: { createdAt: "desc" },
    select: { createdAt: true },
  });

  if (recent) {
    const elapsedSeconds = Math.floor((Date.now() - recent.createdAt.getTime()) / 1000);
    const retryAfterSeconds = Math.max(1, OTP_RESEND_COOLDOWN_SECONDS - elapsedSeconds);
    return {
      ok: false,
      status: 429,
      error: `Please wait ${retryAfterSeconds}s before requesting another code.`,
      retryAfterSeconds,
    };
  }

  const code = generateNumericOtp();
  const codeHash = hashOtpCode(normalizedEmail, params.purpose, code);
  const expiresAt = new Date(Date.now() + OTP_EXPIRY_MINUTES * 60 * 1000);
  const now = new Date();

  const record = await params.db.$transaction(async (tx) => {
    await tx.emailOtp.updateMany({
      where: {
        email: normalizedEmail,
        purpose: params.purpose,
        consumedAt: null,
      },
      data: { consumedAt: now },
    });

    return tx.emailOtp.create({
      data: {
        email: normalizedEmail,
        purpose: params.purpose,
        codeHash,
        attempts: 0,
        maxAttempts: OTP_MAX_ATTEMPTS,
        expiresAt,
      },
      select: { id: true },
    });
  });

  try {
    await sendOtpEmail({
      to: normalizedEmail,
      purpose: params.purpose,
      code,
      recipientName: params.recipientName,
      expiresMinutes: OTP_EXPIRY_MINUTES,
    });
  } catch (err) {
    await params.db.emailOtp.delete({ where: { id: record.id } }).catch(() => undefined);
    const message =
      err instanceof Error
        ? err.message
        : "Unable to send verification email via Resend.";
    return {
      ok: false,
      status: 502,
      error: message,
    };
  }

  return {
    ok: true,
    expiresInMinutes: OTP_EXPIRY_MINUTES,
    cooldownSeconds: OTP_RESEND_COOLDOWN_SECONDS,
  };
}

export async function verifyEmailOtpCode(params: {
  db: DbClient;
  email: string;
  purpose: EmailOtpPurpose;
  code: string;
}): Promise<
  | { ok: true; verificationToken: string }
  | { ok: false; status: 400 | 429; error: string }
> {
  const normalizedEmail = params.email.trim().toLowerCase();
  const cleanCode = params.code.trim();

  const latest = await params.db.emailOtp.findFirst({
    where: {
      email: normalizedEmail,
      purpose: params.purpose,
      consumedAt: null,
    },
    orderBy: { createdAt: "desc" },
  });

  if (!latest) {
    return {
      ok: false,
      status: 400,
      error: "No active verification code found. Please request a new code.",
    };
  }

  if (latest.expiresAt.getTime() <= Date.now()) {
    await params.db.emailOtp.update({
      where: { id: latest.id },
      data: { consumedAt: new Date() },
    });
    return {
      ok: false,
      status: 400,
      error: "This verification code has expired. Please request a new one.",
    };
  }

  if (latest.attempts >= latest.maxAttempts) {
    await params.db.emailOtp.update({
      where: { id: latest.id },
      data: { consumedAt: new Date() },
    });
    return {
      ok: false,
      status: 429,
      error: "Too many incorrect attempts. Please request a new verification code.",
    };
  }

  const matched = verifyOtpHash(normalizedEmail, params.purpose, cleanCode, latest.codeHash);
  if (!matched) {
    const nextAttempts = latest.attempts + 1;
    const exhausted = nextAttempts >= latest.maxAttempts;
    await params.db.emailOtp.update({
      where: { id: latest.id },
      data: {
        attempts: nextAttempts,
        ...(exhausted ? { consumedAt: new Date() } : {}),
      },
    });
    const remaining = Math.max(0, latest.maxAttempts - nextAttempts);
    return {
      ok: false,
      status: exhausted ? 429 : 400,
      error: exhausted
        ? "Too many incorrect attempts. Please request a new verification code."
        : `Incorrect verification code. ${remaining} attempt${remaining === 1 ? "" : "s"} remaining.`,
    };
  }

  await params.db.emailOtp.update({
    where: { id: latest.id },
    data: { consumedAt: new Date() },
  });

  const verificationToken = await createOtpVerificationToken(
    normalizedEmail,
    params.purpose
  );

  return { ok: true, verificationToken };
}
