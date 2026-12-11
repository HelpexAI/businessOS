"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Ban, CheckCircle2, SlidersHorizontal } from "lucide-react";
import { useAutoDismissState } from "@/hooks/useAutoDismissState";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui";
import {
  BUSINESS_TYPE_META,
  getDefaultTabsForBusinessType,
} from "@/lib/navigation/workspaceTabs";
import type { BusinessType } from "@/generated/prisma/enums";

const BUSINESS_TYPES: BusinessType[] = [
  "KIRYANA",
  "MEDICAL",
  "ELECTRONICS",
  "WHOLESALE",
  "REAL_ESTATE",
];

const OPTIONAL_TAB_IDS = new Set(["invoices", "expenses", "reports", "staff"]);

type ControlsSection = "business" | "tabs";

export function AdminTabControlsClient({
  initialDisabledByType,
  initialSuspendedByType,
  workspaceCountsByType,
}: {
  initialDisabledByType: Record<BusinessType, string[]>;
  initialSuspendedByType: Record<BusinessType, boolean>;
  workspaceCountsByType: Record<BusinessType, number>;
}) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<ControlsSection>("business");
  const [selectedType, setSelectedType] = useState<BusinessType>("KIRYANA");
  const [disabledByType, setDisabledByType] = useState<Record<BusinessType, string[]>>(
    initialDisabledByType
  );
  const [suspendedByType, setSuspendedByType] = useState<Record<BusinessType, boolean>>(
    initialSuspendedByType
  );
  const [saving, setSaving] = useState(false);
  const [togglingType, setTogglingType] = useState<BusinessType | null>(null);
  const [notice, setNotice] = useAutoDismissState(null, 4000);
  const [error, setError] = useAutoDismissState(null, 4500);

  const defaultTabs = getDefaultTabsForBusinessType(selectedType);
  const currentDisabled = disabledByType[selectedType] ?? [];
  const meta = BUSINESS_TYPE_META[selectedType];

  const suspendedCount = BUSINESS_TYPES.filter((bt) => suspendedByType[bt]).length;

  const toggleTab = (tabId: string) => {
    if (tabId === "dashboard" || tabId === "settings") return;
    setNotice(null);
    setDisabledByType((prev) => {
      const list = prev[selectedType] ?? [];
      const next = list.includes(tabId)
        ? list.filter((id) => id !== tabId)
        : [...list, tabId];
      return { ...prev, [selectedType]: next };
    });
  };

  const handleSaveTabs = async () => {
    setNotice(null);
    setError(null);
    setSaving(true);
    try {
      const res = await fetch("/api/admin/tab-controls", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          businessType: selectedType,
          disabledTabs: currentDisabled,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Unable to save tab overrides.");
        return;
      }
      setNotice(
        `Saved ${meta.label} tab overrides (${data.workspacesUpdated} workspaces updated).`
      );
      router.refresh();
    } catch {
      setError("Network error while saving tab controls.");
    } finally {
      setSaving(false);
    }
  };

  const handleToggleBusinessSuspension = async (bt: BusinessType) => {
    setNotice(null);
    setError(null);
    setTogglingType(bt);
    const nextSuspended = !suspendedByType[bt];
    const btMeta = BUSINESS_TYPE_META[bt];

    try {
      const res = await fetch("/api/admin/tab-controls", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          businessType: bt,
          isSuspended: nextSuspended,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? `Unable to update ${btMeta.label} status.`);
        return;
      }

      setSuspendedByType((prev) => ({ ...prev, [bt]: nextSuspended }));
      setNotice(
        nextSuspended
          ? `${btMeta.label} suspended. Hidden from Public pages, Registration, Workspace Switcher, and blocked across ${data.workspacesUpdated} existing workspace(s).`
          : `${btMeta.label} restored and active across Public pages, Registration, and Workspaces.`
      );
      router.refresh();
    } catch {
      setError("Network error while updating business type visibility.");
    } finally {
      setTogglingType(null);
    }
  };

  const getScopeLabel = (tabId: string, group: "core" | "vertical" | "system") => {
    if (group === "vertical") return `${meta.shortLabel} Module`;
    if (OPTIONAL_TAB_IDS.has(tabId)) return "Optional";
    return "Core";
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[var(--text-primary)]">
            Platform Controls
          </h1>
          <p className="text-xs text-[var(--text-muted)]">
            Suspend or restore entire business types globally, or customize default sidebar tabs per vertical.
          </p>
        </div>

        {activeTab === "tabs" ? (
          <Button onClick={handleSaveTabs} disabled={saving}>
            {saving ? "Persisting..." : `Save ${meta.shortLabel} Overrides`}
          </Button>
        ) : (
          <Badge tone={suspendedCount > 0 ? "warning" : "positive"} className="self-start sm:self-auto tabular-nums">
            {BUSINESS_TYPES.length - suspendedCount} / {BUSINESS_TYPES.length} business types active
          </Badge>
        )}
      </div>

      {/* Section Tabs inside Controls */}
      <div className="inline-flex rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-card)] p-1">
        <button
          type="button"
          onClick={() => {
            setActiveTab("business");
            setNotice(null);
            setError(null);
          }}
          className={`inline-flex items-center gap-2 rounded-[6px] px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
            activeTab === "business"
              ? "bg-[var(--bg-accent-soft)] text-[var(--accent-primary)]"
              : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
          }`}
        >
          <Ban className="h-3.5 w-3.5" strokeWidth={1.75} />
          <span>Business Controls</span>
          {suspendedCount > 0 ? (
            <span className="rounded-full bg-[var(--semantic-negative-soft)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--semantic-negative)] tabular-nums">
              {suspendedCount}
            </span>
          ) : null}
        </button>
        <button
          type="button"
          onClick={() => {
            setActiveTab("tabs");
            setNotice(null);
            setError(null);
          }}
          className={`inline-flex items-center gap-2 rounded-[6px] px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
            activeTab === "tabs"
              ? "bg-[var(--bg-accent-soft)] text-[var(--accent-primary)]"
              : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
          }`}
        >
          <SlidersHorizontal className="h-3.5 w-3.5" strokeWidth={1.75} />
          <span>Sidebar Tab Controls</span>
        </button>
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

      {activeTab === "business" ? (
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Business Type Visibility &amp; Suspension</CardTitle>
              <CardDescription>
                Suspending a business type removes it completely from the public website, registration wizard, login workspace list, sidebar switcher, and blocks access to all existing workspaces of that type.
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            <TableContainer className="rounded-none border-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Business Type</TableHead>
                    <TableHead>Vertical Summary</TableHead>
                    <TableHead>Existing Workspaces</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {BUSINESS_TYPES.map((bt) => {
                    const m = BUSINESS_TYPE_META[bt];
                    const isSuspended = suspendedByType[bt] ?? false;
                    const count = workspaceCountsByType[bt] ?? 0;
                    const busy = togglingType === bt;

                    return (
                      <TableRow key={bt}>
                        <TableCell>
                          <div>
                            <p className="font-semibold text-[var(--text-primary)]">{m.label}</p>
                            <p className="font-mono text-[11px] text-[var(--text-muted)]">{bt}</p>
                          </div>
                        </TableCell>
                        <TableCell className="text-xs text-[var(--text-muted)]">
                          {m.tagline}
                        </TableCell>
                        <TableCell className="tabular-nums font-medium text-[var(--text-primary)]">
                          {count}
                        </TableCell>
                        <TableCell>
                          <Badge tone={isSuspended ? "negative" : "positive"}>
                            {isSuspended ? "Suspended" : "Active"}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            size="sm"
                            variant={isSuspended ? "secondary" : "danger"}
                            disabled={busy}
                            onClick={() => handleToggleBusinessSuspension(bt)}
                          >
                            {busy ? (
                              "Updating..."
                            ) : isSuspended ? (
                              <>
                                <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                                <span>Restore</span>
                              </>
                            ) : (
                              <>
                                <Ban className="h-3.5 w-3.5" strokeWidth={1.75} />
                                <span>Suspend</span>
                              </>
                            )}
                          </Button>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </TableContainer>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 lg:grid-cols-12">
          <Card className="h-fit lg:col-span-4">
            <CardHeader>
              <div>
                <CardTitle>Select Business Type</CardTitle>
                <CardDescription>Choose vertical to configure</CardDescription>
              </div>
            </CardHeader>
            <CardContent className="space-y-2">
              {BUSINESS_TYPES.map((bt) => {
                const m = BUSINESS_TYPE_META[bt];
                const active = bt === selectedType;
                const disabledCount = (disabledByType[bt] ?? []).length;
                const isSuspended = suspendedByType[bt] ?? false;

                return (
                  <button
                    key={bt}
                    type="button"
                    onClick={() => {
                      setSelectedType(bt);
                      setNotice(null);
                    }}
                    className={`flex w-full items-center justify-between rounded-[8px] border px-3 py-2.5 text-left text-xs transition-colors cursor-pointer ${
                      active
                        ? "border-[var(--accent-primary)] bg-[var(--bg-accent-soft)]"
                        : "border-[var(--border-default)] bg-[var(--bg-card)] hover:bg-[var(--bg-subtle)]"
                    }`}
                  >
                    <div>
                      <p className="font-semibold text-[var(--text-primary)]">{m.label}</p>
                      <p className="text-[11px] text-[var(--text-muted)] tabular-nums">
                        {workspaceCountsByType[bt] ?? 0} workspaces
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {isSuspended ? <Badge tone="negative">Suspended</Badge> : null}
                      {disabledCount > 0 ? (
                        <Badge tone="warning" className="tabular-nums">
                          {disabledCount} disabled
                        </Badge>
                      ) : !isSuspended ? (
                        <Badge tone="default">Default</Badge>
                      ) : null}
                    </div>
                  </button>
                );
              })}
            </CardContent>
          </Card>

          <Card className="lg:col-span-8">
            <CardHeader>
              <div>
                <CardTitle>{meta.label} — Default Tabs</CardTitle>
                <CardDescription>
                  Toggle checkboxes to enable or disable tabs for this vertical
                </CardDescription>
              </div>
              <Badge tone="accent" className="tabular-nums">
                {defaultTabs.length - currentDisabled.length} / {defaultTabs.length} active
              </Badge>
            </CardHeader>
            <CardContent className="p-0">
              <TableContainer className="border-0 rounded-none">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Enabled</TableHead>
                      <TableHead>Tab Label</TableHead>
                      <TableHead>Route Segment</TableHead>
                      <TableHead>Scope</TableHead>
                      <TableHead>State</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {defaultTabs.map((tab) => {
                      const locked = tab.id === "dashboard" || tab.id === "settings";
                      const disabled = currentDisabled.includes(tab.id);
                      const scope = getScopeLabel(tab.id, tab.group);

                      return (
                        <TableRow key={tab.id}>
                          <TableCell>
                            <input
                              type="checkbox"
                              checked={!disabled}
                              disabled={locked}
                              onChange={() => toggleTab(tab.id)}
                              className="h-4 w-4 accent-[var(--accent-primary)] cursor-pointer disabled:cursor-not-allowed"
                            />
                          </TableCell>
                          <TableCell className="font-semibold">{tab.label}</TableCell>
                          <TableCell className="font-mono text-xs text-[var(--text-muted)]">
                            /{tab.segment}
                          </TableCell>
                          <TableCell>
                            <Badge
                              tone={
                                tab.group === "vertical"
                                  ? "accent"
                                  : scope === "Optional"
                                    ? "warning"
                                    : "default"
                              }
                            >
                              {scope}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <Badge tone={disabled ? "negative" : "positive"}>
                              {locked ? "Required" : disabled ? "Disabled" : "Enabled"}
                            </Badge>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </TableContainer>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
