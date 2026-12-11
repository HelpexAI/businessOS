"use client";

import React, { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { z } from "zod";
import { ArrowLeft, Lock, LogOut, Plus } from "lucide-react";
import { ThemeToggle } from "@/components/theme/ThemeProvider";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
} from "@/components/ui";
import { formatPkr } from "@/lib/format";
import { BUSINESS_TYPE_META } from "@/lib/navigation/workspaceTabs";
import type { UserWorkspaceRecord } from "@/lib/auth/workspaces";

const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address."),
  password: z.string().min(1, "Password is required."),
});

interface AuthenticatedUser {
  id: string;
  email: string;
  fullName: string;
  isSuperAdmin: boolean;
}

interface LoginWorkspaceClientProps {
  initialUser: AuthenticatedUser | null;
  initialWorkspaces: UserWorkspaceRecord[];
}

export function LoginWorkspaceClient({
  initialUser,
  initialWorkspaces,
}: LoginWorkspaceClientProps) {
  const router = useRouter();
  const [user, setUser] = useState<AuthenticatedUser | null>(initialUser);
  const [workspaces, setWorkspaces] = useState<UserWorkspaceRecord[]>(initialWorkspaces);

  const [email, setEmail] = useState(initialUser?.email ?? "");
  const [password, setPassword] = useState("");
  const [keepSignedIn, setKeepSignedIn] = useState(true);
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setServerError(null);

    const parsed = loginSchema.safeParse({ email, password });
    if (!parsed.success) {
      const flat = parsed.error.flatten().fieldErrors;
      setFieldErrors({
        email: flat.email?.[0],
        password: flat.password?.[0],
      });
      return;
    }

    setFieldErrors({});
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: parsed.data.email,
          password: parsed.data.password,
          keepSignedIn,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setServerError(data.error ?? "Sign in failed.");
        return;
      }

      const nextWorkspaces: UserWorkspaceRecord[] = data.workspaces ?? [];

      // Single workspace -> route directly to its dashboard
      if (nextWorkspaces.length === 1) {
        router.push(`/${nextWorkspaces[0].id}/dashboard`);
        router.refresh();
        return;
      }

      setUser(data.user);
      setWorkspaces(nextWorkspaces);
      setPassword("");
      router.refresh();
    } catch {
      setServerError("Network error while signing in.");
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    setLoading(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      setUser(null);
      setWorkspaces([]);
      setEmail("");
      setPassword("");
      router.refresh();
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg-page)] px-4 py-8 text-[var(--text-primary)]">
      <div
        className={`mx-auto flex w-full items-center justify-between pb-6 ${
          user ? "max-w-2xl" : "max-w-md"
        }`}
      >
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

      <div className="mx-auto my-auto w-full">
        {!user ? (
          /* Signed Out: Show only Sign In card (hide Business Accounts card) */
          <div className="mx-auto w-full max-w-md">
            <Card>
              <CardHeader>
                <div>
                  <CardTitle className="text-base">Sign In</CardTitle>
                  <CardDescription>
                    Access your isolated business workspaces under one account.
                  </CardDescription>
                </div>
                <Lock className="h-4 w-4 text-[var(--text-muted)]" strokeWidth={1.75} />
              </CardHeader>
              <CardContent className="space-y-4">
                <form onSubmit={handleLogin} className="space-y-4">
                  {serverError ? (
                    <div className="rounded-[8px] border border-[var(--semantic-negative)] bg-[var(--semantic-negative-soft)] px-3 py-2 text-xs font-medium text-[var(--semantic-negative)]">
                      {serverError}
                    </div>
                  ) : null}

                  <Input
                    label="Email"
                    type="email"
                    placeholder="arslan@businessos.pk"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    error={fieldErrors.email}
                  />

                  <Input
                    label="Password"
                    type="password"
                    placeholder="Enter your password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    error={fieldErrors.password}
                  />

                  <div className="flex items-center justify-between gap-2">
                    <label className="flex items-center gap-2 text-xs text-[var(--text-muted)] cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={keepSignedIn}
                        onChange={(e) => setKeepSignedIn(e.target.checked)}
                        className="h-4 w-4 rounded-[4px] border border-[var(--border-default)] accent-[var(--accent-primary)]"
                      />
                      <span>Keep me signed in</span>
                    </label>
                    <Link
                      href="/forgot-password"
                      className="text-xs font-semibold text-[var(--accent-primary)] hover:underline"
                    >
                      Forgot password?
                    </Link>
                  </div>

                  <Button type="submit" fullWidth disabled={loading}>
                    {loading ? "Signing In..." : "Sign In"}
                  </Button>
                </form>

                <div className="flex items-center justify-between border-t border-[var(--border-default)] pt-4 text-xs text-[var(--text-muted)]">
                  <span>New to businessOS?</span>
                  <Link
                    href="/register-business"
                    className="font-semibold text-[var(--accent-primary)] hover:underline"
                  >
                    Register Business
                  </Link>
                </div>
              </CardContent>
            </Card>
          </div>
        ) : (
          /* Signed In with Multiple (or 0) Businesses: Show only Business Accounts card */
          <div className="mx-auto w-full max-w-2xl">
            <Card>
              <CardHeader>
                <div>
                  <CardTitle className="text-base">Business Accounts</CardTitle>
                  <CardDescription>
                    Signed in as {user.email} • Select a workspace to continue
                  </CardDescription>
                </div>
                <div className="flex items-center gap-2">
                  <Link
                    href="/register-business"
                    className="inline-flex h-8 items-center gap-1 rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-subtle)] px-2.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent-primary)] hover:text-[var(--accent-primary)]"
                  >
                    <Plus className="h-3.5 w-3.5" strokeWidth={2} />
                    <span>Register Business</span>
                  </Link>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={handleLogout}
                    disabled={loading}
                  >
                    <LogOut className="h-3.5 w-3.5" strokeWidth={1.75} />
                    <span>Sign Out</span>
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                {workspaces.length === 0 ? (
                  <div className="space-y-3 rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-subtle)] p-5">
                    <p className="text-xs font-semibold text-[var(--text-primary)]">
                      No workspaces found for this account
                    </p>
                    <p className="text-xs text-[var(--text-muted)]">
                      Create your first business workspace to start your 60-day free trial.
                    </p>
                    <Link
                      href="/register-business"
                      className="inline-flex h-8 items-center gap-1.5 rounded-[8px] border border-[var(--accent-primary)] bg-[var(--accent-primary)] px-3 text-xs font-semibold text-[var(--text-on-accent)]"
                    >
                      <Plus className="h-3.5 w-3.5" strokeWidth={2} />
                      <span>Register Business</span>
                    </Link>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {workspaces.map((ws) => {
                      const meta = BUSINESS_TYPE_META[ws.businessType];
                      return (
                        <div
                          key={ws.id}
                          className="flex flex-col justify-between gap-3 rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-subtle)] p-3.5 sm:flex-row sm:items-center"
                        >
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="truncate text-sm font-semibold text-[var(--text-primary)]">
                                {ws.name}
                              </span>
                              <Badge tone="accent">{meta.label}</Badge>
                              <Badge
                                tone={
                                  ws.subscriptionStatus === "ACTIVE"
                                    ? "positive"
                                    : ws.subscriptionStatus === "TRIAL"
                                      ? "warning"
                                      : "default"
                                }
                              >
                                {ws.subscriptionStatus}
                              </Badge>
                            </div>
                            <p className="text-xs text-[var(--text-muted)] tabular-nums">
                              Monthly Plan: {formatPkr(ws.monthlyPricePkr)}/mo
                              {ws.city ? ` • ${ws.city}` : ""}
                            </p>
                          </div>

                          <Link
                            href={`/${ws.id}/dashboard`}
                            className="inline-flex h-8 shrink-0 items-center justify-center rounded-[8px] border border-[var(--accent-primary)] bg-[var(--accent-primary)] px-3.5 text-xs font-semibold text-[var(--text-on-accent)] transition-colors hover:bg-[var(--accent-primary-hover)]"
                          >
                            Open
                          </Link>
                        </div>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </div>
  );
}
