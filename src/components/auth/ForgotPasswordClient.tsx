"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { z } from "zod";
import { ArrowLeft, CheckCircle2, KeyRound } from "lucide-react";
import { ThemeToggle } from "@/components/theme/ThemeProvider";
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
} from "@/components/ui";

const emailSchema = z.object({
  email: z.string().trim().email("Enter a valid email address."),
});

const resetSchema = z
  .object({
    newPassword: z.string().min(6, "Password must be at least 6 characters."),
    confirmPassword: z.string().min(6, "Confirm your new password."),
  })
  .refine((d) => d.newPassword === d.confirmPassword, {
    message: "Passwords do not match.",
    path: ["confirmPassword"],
  });

type ForgotStep = "email" | "otp" | "reset" | "done";

export function ForgotPasswordClient() {
  const [step, setStep] = useState<ForgotStep>("email");
  const [email, setEmail] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [verificationToken, setVerificationToken] = useState<string | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [fieldErrors, setFieldErrors] = useState<Record<string, string | undefined>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);

  const normalizedEmail = email.trim().toLowerCase();

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setTimeout(() => {
      setResendCooldown((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearTimeout(timer);
  }, [resendCooldown]);

  const requestResetOtp = async () => {
    setServerError(null);
    setNotice(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/send-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: normalizedEmail,
          purpose: "PASSWORD_RESET",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (typeof data.retryAfterSeconds === "number") {
          setResendCooldown(data.retryAfterSeconds);
        }
        setServerError(data.error ?? "Unable to send reset code.");
        return;
      }

      setResendCooldown(data.cooldownSeconds ?? 45);
      setNotice(
        data.message ??
          "If an account exists for this email, a 6-digit verification code has been sent."
      );
      setStep("otp");
    } catch {
      setServerError("Network error while sending reset code.");
    } finally {
      setLoading(false);
    }
  };

  const handleSendEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setServerError(null);
    const parsed = emailSchema.safeParse({ email });
    if (!parsed.success) {
      setFieldErrors({ email: parsed.error.flatten().fieldErrors.email?.[0] });
      return;
    }
    setFieldErrors({});
    await requestResetOtp();
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setServerError(null);
    const cleanCode = otpCode.trim();
    if (!/^\d{6}$/.test(cleanCode)) {
      setFieldErrors({ otpCode: "Enter the 6-digit verification code." });
      return;
    }
    setFieldErrors({});
    setLoading(true);
    try {
      const res = await fetch("/api/auth/verify-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: normalizedEmail,
          purpose: "PASSWORD_RESET",
          code: cleanCode,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setServerError(data.error ?? "Invalid verification code.");
        return;
      }

      setVerificationToken(data.verificationToken);
      setStep("reset");
    } catch {
      setServerError("Network error while verifying code.");
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setServerError(null);
    const parsed = resetSchema.safeParse({ newPassword, confirmPassword });
    if (!parsed.success) {
      const flat = parsed.error.flatten().fieldErrors;
      setFieldErrors({
        newPassword: flat.newPassword?.[0],
        confirmPassword: flat.confirmPassword?.[0],
      });
      return;
    }
    setFieldErrors({});
    setLoading(true);
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: normalizedEmail,
          verificationToken,
          newPassword: parsed.data.newPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setServerError(data.error ?? "Unable to update password.");
        return;
      }

      setNewPassword("");
      setConfirmPassword("");
      setStep("done");
    } catch {
      setServerError("Network error while updating password.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg-page)] px-4 py-8 text-[var(--text-primary)]">
      <div className="mx-auto flex w-full max-w-md items-center justify-between pb-6">
        <div className="flex items-center gap-4">
          <Link
            href="/login"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.75} />
            <span>Back to Sign In</span>
          </Link>
          <Link href="/" className="inline-flex items-center gap-2 text-sm font-bold tracking-tight">
            <Image
              src="/logo.png"
              alt="businessOS logo"
              width={24}
              height={24}
              className="h-6 w-6 shrink-0 rounded-[6px] object-cover"
            />
            <span>
              business<span className="text-[var(--accent-primary)]">OS</span>
            </span>
          </Link>
        </div>
        <ThemeToggle />
      </div>

      <div className="mx-auto my-auto w-full max-w-md">
        <Card>
          <CardHeader>
            <div>
              <CardTitle className="text-base">
                {step === "email"
                  ? "Reset Password"
                  : step === "otp"
                    ? "Enter Verification Code"
                    : step === "reset"
                      ? "Choose New Password"
                      : "Password Updated"}
              </CardTitle>
              <CardDescription>
                {step === "email"
                  ? "We will send a 6-digit security code to your registered email."
                  : step === "otp"
                    ? `Check your inbox for ${normalizedEmail}.`
                    : step === "reset"
                      ? "Set a new password for your businessOS account."
                      : "Your password has been reset cleanly."}
              </CardDescription>
            </div>
            {step === "done" ? (
              <CheckCircle2
                className="h-4 w-4 text-[var(--semantic-positive)]"
                strokeWidth={1.75}
              />
            ) : (
              <KeyRound className="h-4 w-4 text-[var(--text-muted)]" strokeWidth={1.75} />
            )}
          </CardHeader>

          <CardContent className="space-y-4">
            {serverError ? (
              <div className="rounded-[8px] border border-[var(--semantic-negative)] bg-[var(--semantic-negative-soft)] px-3 py-2 text-xs font-medium text-[var(--semantic-negative)]">
                {serverError}
              </div>
            ) : null}

            {notice && step === "otp" ? (
              <div className="rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-subtle)] px-3 py-2 text-xs text-[var(--text-primary)]">
                {notice}
              </div>
            ) : null}

            {step === "email" ? (
              <form onSubmit={handleSendEmail} className="space-y-4">
                <Input
                  label="Registered Email"
                  type="email"
                  placeholder="arslan@businessos.pk"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  error={fieldErrors.email}
                />
                <Button type="submit" fullWidth disabled={loading}>
                  {loading ? "Sending Code..." : "Send Reset Code"}
                </Button>
              </form>
            ) : null}

            {step === "otp" ? (
              <form onSubmit={handleVerifyOtp} className="space-y-4">
                <Input
                  label="6-Digit Security Code"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  placeholder="123456"
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                  error={fieldErrors.otpCode}
                  className="font-mono text-base tracking-[0.25em] tabular-nums"
                />

                <Button type="submit" fullWidth disabled={loading}>
                  {loading ? "Verifying Code..." : "Verify Code"}
                </Button>

                <div className="flex items-center justify-between border-t border-[var(--border-default)] pt-3 text-xs">
                  <button
                    type="button"
                    disabled={resendCooldown > 0 || loading}
                    onClick={requestResetOtp}
                    className="font-semibold text-[var(--accent-primary)] hover:underline disabled:cursor-not-allowed disabled:text-[var(--text-muted)] disabled:no-underline cursor-pointer"
                  >
                    {resendCooldown > 0
                      ? `Resend in ${resendCooldown}s`
                      : "Resend code"}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setStep("email");
                      setOtpCode("");
                      setServerError(null);
                      setNotice(null);
                    }}
                    className="text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                  >
                    Change email
                  </button>
                </div>
              </form>
            ) : null}

            {step === "reset" ? (
              <form onSubmit={handleResetPassword} className="space-y-4">
                <Input
                  label="New Password"
                  type="password"
                  placeholder="Minimum 6 characters"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  error={fieldErrors.newPassword}
                />
                <Input
                  label="Confirm New Password"
                  type="password"
                  placeholder="Re-enter new password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  error={fieldErrors.confirmPassword}
                />
                <Button type="submit" fullWidth disabled={loading}>
                  {loading ? "Updating Password..." : "Update Password"}
                </Button>
              </form>
            ) : null}

            {step === "done" ? (
              <div className="space-y-4">
                <div className="rounded-[8px] border border-[var(--semantic-positive)] bg-[var(--semantic-positive-soft)] px-3.5 py-3 text-xs font-medium text-[var(--semantic-positive)]">
                  Your password for {normalizedEmail} has been updated.
                </div>
                <Link
                  href="/login"
                  className="inline-flex h-10 w-full items-center justify-center rounded-[8px] border border-[var(--accent-primary)] bg-[var(--accent-primary)] px-4 text-xs font-semibold text-[var(--text-on-accent)] transition-colors hover:bg-[var(--accent-primary-hover)]"
                >
                  Sign In with New Password
                </Link>
              </div>
            ) : null}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
