"use client";

import React, { useState } from "react";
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

export function AdminTabControlsClient({
  initialDisabledByType,
  workspaceCountsByType,
}: {
  initialDisabledByType: Record<BusinessType, string[]>;
  workspaceCountsByType: Record<BusinessType, number>;
}) {
  const [selectedType, setSelectedType] = useState<BusinessType>("KIRYANA");
  const [disabledByType, setDisabledByType] = useState<Record<BusinessType, string[]>>(
    initialDisabledByType
  );
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useAutoDismissState(null, 3500);
  const [error, setError] = useAutoDismissState(null, 4500);

  const defaultTabs = getDefaultTabsForBusinessType(selectedType);
  const currentDisabled = disabledByType[selectedType] ?? [];
  const meta = BUSINESS_TYPE_META[selectedType];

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

  const handleSave = async () => {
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
    } catch {
      setError("Network error while saving tab controls.");
    } finally {
      setSaving(false);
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
            Rare Business-Type Tab Controls
          </h1>
          <p className="text-xs text-[var(--text-muted)]">
            Override default sidebar tabs per BusinessType. Changes sync immediately to workspace sidebars and route guards.
          </p>
        </div>

        <Button onClick={handleSave} disabled={saving}>
          {saving ? "Persisting..." : `Save ${meta.shortLabel} Overrides`}
        </Button>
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
                  {disabledCount > 0 ? (
                    <Badge tone="warning" className="tabular-nums">
                      {disabledCount} disabled
                    </Badge>
                  ) : (
                    <Badge tone="default">Default</Badge>
                  )}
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
    </div>
  );
}
