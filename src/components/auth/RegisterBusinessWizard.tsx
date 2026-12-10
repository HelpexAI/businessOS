"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { z } from "zod";
import { ArrowLeft, ArrowRight, Check } from "lucide-react";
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
import {
  BUSINESS_TYPE_META,
  getWorkspaceTabs,
} from "@/lib/navigation/workspaceTabs";
import type { BusinessType } from "@/generated/prisma/enums";

const BUSINESS_TYPES: BusinessType[] = [
  "KIRYANA",
  "MEDICAL",
  "ELECTRONICS",
  "WHOLESALE",
  "REAL_ESTATE",
];

const stepOneSchema = z
  .object({
    fullName: z.string().trim().min(2, "Full name must be at least 2 characters."),
    email: z.string().trim().email("Enter a valid email address."),
    password: z.string().min(6, "Password must be at least 6 characters."),
    confirmPassword: z.string().min(6, "Confirm your password."),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match.",
    path: ["confirmPassword"],
  });

const stepThreeSchema = z.object({
  businessName: z.string().trim().min(2, "Business name must be at least 2 characters."),
  phone: z.string().trim().min(7, "Enter a valid phone number."),
  city: z.string().trim().min(2, "City is required."),
  startTrial: z.boolean(),
});

interface AuthenticatedUser {
  id: string;
  email: string;
  fullName: string;
}

interface RegisterBusinessWizardProps {
  initialUser: AuthenticatedUser | null;
  initialBusinessType?: BusinessType;
}

export function RegisterBusinessWizard({
  initialUser,
  initialBusinessType = "KIRYANA",
}: RegisterBusinessWizardProps) {
  const router = useRouter();
  const isAuthenticated = Boolean(initialUser);

  const [step, setStep] = useState<1 | 2 | 3>(isAuthenticated ? 2 : 1);

  // Step 1 state
  const [fullName, setFullName] = useState(initialUser?.fullName ?? "");
  const [email, setEmail] = useState(initialUser?.email ?? "");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [step1Errors, setStep1Errors] = useState<Record<string, string | undefined>>({});

  // Step 2 state
  const [businessType, setBusinessType] = useState<BusinessType>(initialBusinessType);

  // Step 3 state
  const [businessName, setBusinessName] = useState("");
  const [phone, setPhone] = useState("");
  const [city, setCity] = useState("");
  const [startTrial, setStartTrial] = useState(true);
  const [step3Errors, setStep3Errors] = useState<Record<string, string | undefined>>({});

  const [serverError, setServerError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const selectedMeta = BUSINESS_TYPE_META[businessType];
  const includedTabs = getWorkspaceTabs(businessType);

  const handleNextFromStep1 = (e: React.FormEvent) => {
    e.preventDefault();
    setServerError(null);
    const parsed = stepOneSchema.safeParse({
      fullName,
      email,
      password,
      confirmPassword,
    });
    if (!parsed.success) {
      const flat = parsed.error.flatten().fieldErrors;
      setStep1Errors({
        fullName: flat.fullName?.[0],
        email: flat.email?.[0],
        password: flat.password?.[0],
        confirmPassword: flat.confirmPassword?.[0],
      });
      return;
    }
    setStep1Errors({});
    setStep(2);
  };

  const handleCreateWorkspace = async (e: React.FormEvent) => {
    e.preventDefault();
    setServerError(null);

    const parsed = stepThreeSchema.safeParse({
      businessName,
      phone,
      city,
      startTrial,
    });

    if (!parsed.success) {
      const flat = parsed.error.flatten().fieldErrors;
      setStep3Errors({
        businessName: flat.businessName?.[0],
        phone: flat.phone?.[0],
        city: flat.city?.[0],
      });
      return;
    }

    setStep3Errors({});
    setSubmitting(true);

    try {
      const endpoint = isAuthenticated ? "/api/workspaces" : "/api/auth/register";
      const payload = isAuthenticated
        ? {
            businessName: parsed.data.businessName,
            businessType,
            phone: parsed.data.phone,
            city: parsed.data.city,
            startTrial: parsed.data.startTrial,
          }
        : {
            fullName,
            email,
            password,
            businessName: parsed.data.businessName,
            businessType,
            phone: parsed.data.phone,
            city: parsed.data.city,
            startTrial: parsed.data.startTrial,
          };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();

      if (!res.ok) {
        setServerError(data.error ?? "Unable to register business workspace.");
        return;
      }

      const newWorkspaceId = data.workspace?.id;
      if (newWorkspaceId) {
        router.push(`/${newWorkspaceId}/dashboard`);
        router.refresh();
      } else {
        router.push("/login");
      }
    } catch {
      setServerError("Network error while creating workspace.");
    } finally {
      setSubmitting(false);
    }
  };

  const steps = [
    { num: 1, title: "Account & Login" },
    { num: 2, title: "Business Type & Plan" },
    { num: 3, title: "Business Details & Launch" },
  ] as const;

  return (
    <div className="min-h-screen bg-[var(--bg-page)] px-4 py-8 text-[var(--text-primary)]">
      <div className="mx-auto flex w-full max-w-3xl items-center justify-between pb-6">
        <div className="flex items-center gap-4">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.75} />
            <span>Back to Home</span>
          </Link>
          <span className="text-sm font-bold tracking-tight">
            business<span className="text-[var(--accent-primary)]">OS</span>
          </span>
        </div>
        <ThemeToggle />
      </div>

      <div className="mx-auto w-full max-w-3xl space-y-5">
        {/* 3-Step Progress Bar */}
        <div className="grid gap-2 rounded-[12px] border border-[var(--border-default)] bg-[var(--bg-card)] p-3 sm:grid-cols-3">
          {steps.map((item) => {
            const completed =
              (item.num === 1 && isAuthenticated) || step > item.num;
            const active = step === item.num;

            return (
              <div
                key={item.num}
                className={`flex items-center gap-2.5 rounded-[8px] border px-3 py-2 text-xs ${
                  active
                    ? "border-[var(--accent-primary)] bg-[var(--bg-accent-soft)] font-semibold text-[var(--accent-primary)]"
                    : completed
                      ? "border-[var(--border-default)] bg-[var(--semantic-positive-soft)] text-[var(--semantic-positive)]"
                      : "border-[var(--border-default)] bg-[var(--bg-subtle)] text-[var(--text-muted)]"
                }`}
              >
                <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-[6px] border border-current text-[11px] font-bold tabular-nums">
                  {completed ? <Check className="h-3 w-3" strokeWidth={2.5} /> : item.num}
                </span>
                <div className="min-w-0">
                  <p className="truncate">{item.title}</p>
                  {item.num === 1 && initialUser ? (
                    <p className="truncate text-[10px] font-normal">
                      Signed in as {initialUser.email}
                    </p>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>

        {/* Active Step Card */}
        <Card>
          <CardHeader>
            <div>
              <CardTitle className="text-base">
                {step === 1
                  ? "Step 1: Account & Login Credentials"
                  : step === 2
                    ? "Step 2: Select Business Type & Monthly Plan"
                    : "Step 3: Business Details & Launch"}
              </CardTitle>
              <CardDescription>
                {step === 1
                  ? "Create your owner login or sign in to add an isolated business workspace."
                  : step === 2
                    ? "Each vertical unlocks only its relevant tabs and isolated data schema."
                    : "Configure your workspace profile and activate your 60-day free trial."}
              </CardDescription>
            </div>
            {initialUser ? (
              <Badge tone="positive">Signed in as {initialUser.email}</Badge>
            ) : (
              <Badge tone="accent">60-Day Free Trial</Badge>
            )}
          </CardHeader>

          <CardContent className="space-y-5">
            {serverError ? (
              <div className="rounded-[8px] border border-[var(--semantic-negative)] bg-[var(--semantic-negative-soft)] px-3 py-2 text-xs font-medium text-[var(--semantic-negative)]">
                {serverError}
              </div>
            ) : null}

            {/* STEP 1 */}
            {step === 1 ? (
              <form onSubmit={handleNextFromStep1} className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <Input
                    label="Owner Full Name"
                    placeholder="Arslan Tariq"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    error={step1Errors.fullName}
                  />
                  <Input
                    label="Email Address"
                    type="email"
                    placeholder="arslan@businessos.pk"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    error={step1Errors.email}
                  />
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <Input
                    label="Password"
                    type="password"
                    placeholder="Minimum 6 characters"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    error={step1Errors.password}
                  />
                  <Input
                    label="Confirm Password"
                    type="password"
                    placeholder="Re-enter password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    error={step1Errors.confirmPassword}
                  />
                </div>

                <div className="flex items-center justify-between border-t border-[var(--border-default)] pt-4">
                  <span className="text-xs text-[var(--text-muted)]">
                    Already registered?{" "}
                    <Link
                      href="/login"
                      className="font-semibold text-[var(--accent-primary)] hover:underline"
                    >
                      Sign in first
                    </Link>
                  </span>
                  <Button type="submit">
                    <span>Continue to Business Type</span>
                    <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} />
                  </Button>
                </div>
              </form>
            ) : null}

            {/* STEP 2 */}
            {step === 2 ? (
              <div className="space-y-5">
                <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                  {BUSINESS_TYPES.map((bt) => {
                    const meta = BUSINESS_TYPE_META[bt];
                    const selected = bt === businessType;
                    return (
                      <button
                        key={bt}
                        type="button"
                        onClick={() => setBusinessType(bt)}
                        className={`flex flex-col justify-between rounded-[8px] border p-3.5 text-left transition-colors cursor-pointer ${
                          selected
                            ? "border-[var(--accent-primary)] bg-[var(--bg-accent-soft)]"
                            : "border-[var(--border-default)] bg-[var(--bg-subtle)] hover:border-[var(--border-strong)]"
                        }`}
                      >
                        <div className="space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-[var(--text-primary)]">
                              {meta.label}
                            </span>
                            {selected ? (
                              <Check
                                className="h-3.5 w-3.5 shrink-0 text-[var(--accent-primary)]"
                                strokeWidth={2.5}
                              />
                            ) : null}
                          </div>
                          <p className="text-sm font-bold text-[var(--accent-primary)] tabular-nums">
                            {formatPkr(meta.monthlyPricePkr)}/mo
                          </p>
                        </div>
                        <p className="mt-2 text-[11px] leading-relaxed text-[var(--text-muted)]">
                          {meta.tagline}
                        </p>
                      </button>
                    );
                  })}
                </div>

                {/* Included Tabs Scope Summary */}
                <div className="rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-subtle)] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-[var(--text-primary)]">
                      Included Navigation Tabs for {selectedMeta.label} ({includedTabs.length})
                    </p>
                    <span className="text-xs font-semibold text-[var(--accent-primary)] tabular-nums">
                      {formatPkr(selectedMeta.monthlyPricePkr)}/mo after 60-day trial
                    </span>
                  </div>
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {includedTabs.map((tab) => (
                      <span
                        key={tab.id}
                        className="rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-card)] px-2 py-1 text-[11px] font-medium text-[var(--text-primary)]"
                      >
                        {tab.label}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="flex items-center justify-between border-t border-[var(--border-default)] pt-4">
                  {isAuthenticated ? (
                    <Link
                      href="/login"
                      className="text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                    >
                      Back to Business Accounts
                    </Link>
                  ) : (
                    <Button variant="secondary" onClick={() => setStep(1)}>
                      Back to Account
                    </Button>
                  )}

                  <Button onClick={() => setStep(3)}>
                    <span>Continue to Business Details</span>
                    <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} />
                  </Button>
                </div>
              </div>
            ) : null}

            {/* STEP 3 */}
            {step === 3 ? (
              <form onSubmit={handleCreateWorkspace} className="space-y-4">
                <div className="rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-subtle)] p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-semibold text-[var(--text-primary)]">
                        Selected Vertical: {selectedMeta.label}
                      </p>
                      <p className="text-[11px] text-[var(--text-muted)]">
                        Owner: {initialUser ? initialUser.email : email}
                      </p>
                    </div>
                    <Badge tone="accent" className="tabular-nums">
                      {formatPkr(selectedMeta.monthlyPricePkr)}/mo
                    </Badge>
                  </div>
                </div>

                <Input
                  label="Business Name"
                  placeholder="e.g. Al-Madina Kiryana Store"
                  value={businessName}
                  onChange={(e) => setBusinessName(e.target.value)}
                  error={step3Errors.businessName}
                />

                <div className="grid gap-4 sm:grid-cols-2">
                  <Input
                    label="Business Phone"
                    placeholder="0300-1234567"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    error={step3Errors.phone}
                  />
                  <Input
                    label="City"
                    placeholder="Lahore"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    error={step3Errors.city}
                  />
                </div>

                <label className="flex items-center gap-2.5 rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-subtle)] px-3.5 py-2.5 text-xs font-medium text-[var(--text-primary)] cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={startTrial}
                    onChange={(e) => setStartTrial(e.target.checked)}
                    className="h-4 w-4 rounded-[4px] border border-[var(--border-default)] accent-[var(--accent-primary)]"
                  />
                  <span>Start 60-day free trial (no card required today)</span>
                </label>

                <div className="flex items-center justify-between border-t border-[var(--border-default)] pt-4">
                  <Button variant="secondary" onClick={() => setStep(2)}>
                    Back to Plan
                  </Button>
                  <Button type="submit" disabled={submitting}>
                    {submitting ? "Launching Workspace..." : "Launch Workspace"}
                  </Button>
                </div>
              </form>
            ) : null}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
