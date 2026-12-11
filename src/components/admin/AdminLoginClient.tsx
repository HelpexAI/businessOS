"use client";

import React, { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { z } from "zod";
import { ArrowLeft, ShieldCheck } from "lucide-react";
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

const adminLoginSchema = z.object({
  username: z.string().trim().min(1, "Username is required."),
  password: z.string().min(1, "Password is required."),
});

export function AdminLoginClient({
  currentUserEmail,
}: {
  currentUserEmail?: string | null;
}) {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [keepSignedIn, setKeepSignedIn] = useState(true);
  const [fieldErrors, setFieldErrors] = useState<{
    username?: string;
    password?: string;
  }>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setServerError(null);

    const parsed = adminLoginSchema.safeParse({ username, password });
    if (!parsed.success) {
      const flat = parsed.error.flatten().fieldErrors;
      setFieldErrors({
        username: flat.username?.[0],
        password: flat.password?.[0],
      });
      return;
    }

    setFieldErrors({});
    setLoading(true);

    try {
      const res = await fetch("/api/admin/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: parsed.data.username,
          password: parsed.data.password,
          keepSignedIn,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setServerError(data.error ?? "Admin sign in failed.");
        return;
      }

      setPassword("");
      router.refresh();
    } catch {
      setServerError("Network error while signing in to Admin Panel.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg-page)] px-4 py-8 text-[var(--text-primary)]">
      <div className="mx-auto flex w-full max-w-md items-center justify-between pb-6">
        <div className="flex items-center gap-4">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.75} />
            <span>Back to Home</span>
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
              <CardTitle className="text-base">Platform Admin Sign In</CardTitle>
              <CardDescription>
                Sign in with your administrator username and password.
              </CardDescription>
            </div>
            <ShieldCheck className="h-4 w-4 text-[var(--accent-primary)]" strokeWidth={1.75} />
          </CardHeader>
          <CardContent className="space-y-4">
            {currentUserEmail ? (
              <div className="rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-subtle)] px-3 py-2 text-xs text-[var(--text-muted)]">
                Currently signed in as <span className="font-semibold text-[var(--text-primary)]">{currentUserEmail}</span>. Enter platform admin credentials to switch session.
              </div>
            ) : null}

            <form onSubmit={handleSubmit} className="space-y-4">
              {serverError ? (
                <div className="rounded-[8px] border border-[var(--semantic-negative)] bg-[var(--semantic-negative-soft)] px-3 py-2 text-xs font-medium text-[var(--semantic-negative)]">
                  {serverError}
                </div>
              ) : null}

              <Input
                label="Username"
                type="text"
                autoComplete="username"
                placeholder="admin"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                error={fieldErrors.username}
              />

              <Input
                label="Password"
                type="password"
                autoComplete="current-password"
                placeholder="Enter admin password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                error={fieldErrors.password}
              />

              <label className="flex items-center gap-2 text-xs text-[var(--text-muted)] cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={keepSignedIn}
                  onChange={(e) => setKeepSignedIn(e.target.checked)}
                  className="h-4 w-4 rounded-[4px] border border-[var(--border-default)] accent-[var(--accent-primary)]"
                />
                <span>Keep me signed in</span>
              </label>

              <Button type="submit" fullWidth disabled={loading}>
                {loading ? "Signing In..." : "Sign In to Admin"}
              </Button>
            </form>

            <div className="flex items-center justify-between border-t border-[var(--border-default)] pt-4 text-xs text-[var(--text-muted)]">
              <span>Looking for your business?</span>
              <Link
                href="/login"
                className="font-semibold text-[var(--accent-primary)] hover:underline"
              >
                Business Login
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
