"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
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
import { useAutoDismissState } from "@/hooks/useAutoDismissState";
import { BUSINESS_TYPE_META } from "@/lib/navigation/workspaceTabs";
import type { BusinessType, SubscriptionStatus } from "@/generated/prisma/enums";

export function SettingsClient({
  workspaceId,
  businessType,
  monthlyPricePkr,
  initialSubscriptionStatus,
  initialTrialEndsAt,
  initialDetails,
}: {
  workspaceId: string;
  businessType: BusinessType;
  monthlyPricePkr: number;
  initialSubscriptionStatus: SubscriptionStatus;
  initialTrialEndsAt: string;
  initialDetails: {
    name: string;
    phone: string;
    city: string;
    address: string;
    receiptFooter: string;
  };
}) {
  const router = useRouter();
  const [name, setName] = useState(initialDetails.name);
  const [phone, setPhone] = useState(initialDetails.phone);
  const [city, setCity] = useState(initialDetails.city);
  const [address, setAddress] = useState(initialDetails.address);
  const [receiptFooter, setReceiptFooter] = useState(initialDetails.receiptFooter);

  const [subStatus, setSubStatus] = useState(initialSubscriptionStatus);
  const [nextBilling, setNextBilling] = useState(initialTrialEndsAt);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useAutoDismissState(null, 3500);
  const [error, setError] = useAutoDismissState(null, 4500);

  const meta = BUSINESS_TYPE_META[businessType];

  const handleSaveDetails = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    setError(null);
    setSaving(true);
    try {
      const res = await fetch(`/api/workspaces/${workspaceId}/settings`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "UPDATE_DETAILS",
          name,
          phone,
          city,
          address,
          receiptFooter,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Unable to save business details.");
        return;
      }
      setNotice("Business details saved.");
      router.refresh();
    } catch {
      setError("Network error while saving settings.");
    } finally {
      setSaving(false);
    }
  };

  const handleRenewPlan = async () => {
    setNotice(null);
    setError(null);
    setSaving(true);
    try {
      const res = await fetch(`/api/workspaces/${workspaceId}/settings`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "RENEW_PLAN" }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Unable to renew workspace plan.");
        return;
      }
      setSubStatus(data.subscriptionStatus);
      setNextBilling(data.trialEndsAt);
      setNotice("Workspace plan renewed and set to ACTIVE.");
      router.refresh();
    } catch {
      setError("Network error while renewing plan.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-[var(--text-primary)]">
          Workspace Settings
        </h1>
        <p className="text-xs text-[var(--text-muted)]">
          Configure business profile, receipt footer, and subscription billing.
        </p>
      </div>

      {notice ? (
        <div className="rounded-[8px] border border-[var(--semantic-positive)] bg-[var(--semantic-positive-soft)] px-3 py-2 text-xs font-medium text-[var(--semantic-positive)]">
          {notice}
        </div>
      ) : null}
      {error ? (
        <div className="rounded-[8px] border border-[var(--semantic-negative)] bg-[var(--semantic-negative-soft)] px-3 py-2 text-xs font-medium text-[var(--semantic-negative)]">
          {error}
        </div>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-12">
        {/* Left: Business Details Form */}
        <Card className="lg:col-span-7">
          <CardHeader>
            <div>
              <CardTitle>Business Details</CardTitle>
              <CardDescription>Shown on printed 80mm thermal and A4 invoices</CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSaveDetails} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <Input
                  label="Business Name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
                <Input
                  label="Business Type (Read-Only)"
                  value={meta.label}
                  disabled
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <Input
                  label="Phone"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
                <Input
                  label="City"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                />
              </div>

              <Input
                label="Address"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
              />

              <Input
                label="Receipt Footer Note"
                placeholder="Thank you for shopping with us! No return without receipt."
                value={receiptFooter}
                onChange={(e) => setReceiptFooter(e.target.value)}
              />

              <div className="flex justify-end pt-2">
                <Button type="submit" disabled={saving}>
                  {saving ? "Saving..." : "Save Details"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        {/* Right: Workspace Plan Card */}
        <Card className="h-fit lg:col-span-5">
          <CardHeader>
            <div>
              <CardTitle>Workspace Plan</CardTitle>
              <CardDescription>Isolated subscription for this business</CardDescription>
            </div>
            <Badge tone={subStatus === "ACTIVE" ? "positive" : "warning"}>
              {subStatus}
            </Badge>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2.5 rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-subtle)] p-4 text-xs">
              <div className="flex justify-between">
                <span className="text-[var(--text-muted)]">Package</span>
                <span className="font-semibold text-[var(--text-primary)]">{meta.label}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--text-muted)]">Monthly Rate</span>
                <span className="font-bold text-[var(--accent-primary)] tabular-nums">
                  {formatPkr(monthlyPricePkr)}/mo
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--text-muted)]">Status</span>
                <span className="font-semibold text-[var(--text-primary)]">{subStatus}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--text-muted)]">Next Billing Date</span>
                <span className="font-semibold tabular-nums">
                  {new Date(nextBilling).toLocaleDateString("en-PK", {
                    dateStyle: "medium",
                  })}
                </span>
              </div>
            </div>

            <Button fullWidth onClick={handleRenewPlan} disabled={saving}>
              Renew / Upgrade Plan
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
