"use client";

import React, { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowLeftRight,
  BadgePercent,
  BarChart3,
  Building2,
  CalendarClock,
  ChevronDown,
  ClipboardCheck,
  FileText,
  FlaskConical,
  Gauge,
  Landmark,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  Receipt,
  RotateCcw,
  Route,
  Settings,
  ShieldAlert,
  ShieldCheck,
  ShoppingCart,
  Sliders,
  Smartphone,
  Truck,
  UserCog,
  Users,
  Warehouse,
  Wrench,
  X,
} from "lucide-react";
import { ThemeToggle } from "@/components/theme/ThemeProvider";
import { useAutoRefreshOnFocus } from "@/hooks/useAutoRefreshOnFocus";
import { formatPkr } from "@/lib/format";
import {
  BUSINESS_TYPE_META,
  getWorkspaceTabs,
  type WorkspaceTabIcon,
} from "@/lib/navigation/workspaceTabs";
import type { BusinessType, SubscriptionStatus } from "@/generated/prisma/enums";

const ICON_MAP: Record<
  WorkspaceTabIcon,
  React.ComponentType<{ className?: string; strokeWidth?: number }>
> = {
  "layout-dashboard": LayoutDashboard,
  "shopping-cart": ShoppingCart,
  "file-text": FileText,
  "arrow-left-right": ArrowLeftRight,
  package: Package,
  users: Users,
  truck: Truck,
  receipt: Receipt,
  "clipboard-check": ClipboardCheck,
  "flask-conical": FlaskConical,
  "shield-alert": ShieldAlert,
  warehouse: Warehouse,
  route: Route,
  smartphone: Smartphone,
  "calendar-clock": CalendarClock,
  wrench: Wrench,
  "building-2": Building2,
  gauge: Gauge,
  landmark: Landmark,
  "badge-percent": BadgePercent,
  "bar-chart-3": BarChart3,
  settings: Settings,
  sliders: Sliders,
  "rotate-ccw": RotateCcw,
  "user-cog": UserCog,
};

export interface SidebarWorkspaceItem {
  id: string;
  name: string;
  slug: string;
  businessType: BusinessType;
  city: string | null;
  monthlyPricePkr: number;
  subscriptionStatus: SubscriptionStatus;
  disabledTabs: string[];
}

interface WorkspaceSidebarProps {
  workspace: SidebarWorkspaceItem;
  workspaces: SidebarWorkspaceItem[];
  userEmail: string;
  isSuperAdmin?: boolean;
}

export function WorkspaceSidebar({
  workspace,
  workspaces,
  userEmail,
  isSuperAdmin = false,
}: WorkspaceSidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useAutoRefreshOnFocus();

  const tabs = getWorkspaceTabs(workspace.businessType, workspace.disabledTabs);
  const coreTabs = tabs.filter((t) => t.group === "core");
  const verticalTabs = tabs.filter((t) => t.group === "vertical");
  const systemTabs = tabs.filter((t) => t.group === "system");
  const meta = BUSINESS_TYPE_META[workspace.businessType];

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  };

  const renderTabGroup = (title: string, items: typeof tabs) => {
    if (items.length === 0) return null;
    return (
      <div className="space-y-1">
        <p className="px-2.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
          {title}
        </p>
        <nav className="space-y-0.5">
          {items.map((tab) => {
            const href = `/${workspace.id}/${tab.segment}`;
            const isActive =
              pathname === href ||
              (tab.segment === "dashboard" && pathname === `/${workspace.id}`);
            const Icon = ICON_MAP[tab.icon];

            return (
              <Link
                key={tab.id}
                href={href}
                prefetch={false}
                onClick={() => {
                  setMobileOpen(false);
                  if (pathname === href) {
                    router.refresh();
                  }
                }}
                className={`flex h-9 items-center gap-2.5 rounded-[8px] px-2.5 text-[13px] font-medium transition-colors ${
                  isActive
                    ? "border border-[var(--border-default)] bg-[var(--bg-accent-soft)] font-semibold text-[var(--accent-primary)]"
                    : "border border-transparent text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                <span className="truncate">{tab.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>
    );
  };

  const sidebarContent = (
    <div className="flex h-full w-[220px] flex-col border-r border-[var(--border-default)] bg-[var(--bg-sidebar)]">
      {/* Brand + Workspace Switcher */}
      <div className="border-b border-[var(--border-default)] p-3">
        <div className="mb-2.5 flex items-center justify-between px-1">
          <Link
            href="/"
            className="flex items-center gap-2 text-sm font-bold tracking-tight text-[var(--text-primary)]"
          >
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
          <span className="rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[10px] font-semibold uppercase text-[var(--text-muted)]">
            {meta.shortLabel}
          </span>
        </div>

        <div className="relative">
          <button
            type="button"
            onClick={() => setSwitcherOpen((prev) => !prev)}
            className="flex w-full items-center justify-between gap-2 rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-card)] px-2.5 py-2 text-left transition-colors hover:bg-[var(--bg-subtle)] cursor-pointer"
          >
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-[var(--text-primary)]">
                {workspace.name}
              </p>
              <p className="truncate text-[11px] text-[var(--text-muted)] tabular-nums">
                {workspace.city ? `${workspace.city} • ` : ""}
                {formatPkr(workspace.monthlyPricePkr)}/mo
              </p>
            </div>
            <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" strokeWidth={1.75} />
          </button>

          {switcherOpen ? (
            <div className="absolute left-0 right-0 top-[calc(100%+4px)] z-30 rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-card)] p-1">
              <p className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Switch Workspace
              </p>
              {workspaces.map((ws) => {
                const selected = ws.id === workspace.id;
                return (
                  <button
                    key={ws.id}
                    type="button"
                    onClick={() => {
                      setSwitcherOpen(false);
                      setMobileOpen(false);
                      router.push(`/${ws.id}/dashboard`);
                    }}
                    className={`flex w-full items-center justify-between gap-2 rounded-[6px] px-2 py-1.5 text-left text-xs transition-colors cursor-pointer ${
                      selected
                        ? "bg-[var(--bg-accent-soft)] font-semibold text-[var(--accent-primary)]"
                        : "text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                    }`}
                  >
                    <span className="truncate">{ws.name}</span>
                    <span className="shrink-0 text-[10px] text-[var(--text-muted)]">
                      {BUSINESS_TYPE_META[ws.businessType].shortLabel}
                    </span>
                  </button>
                );
              })}
              <div className="mt-1 border-t border-[var(--border-default)] pt-1">
                <Link
                  href="/register-business"
                  onClick={() => setSwitcherOpen(false)}
                  className="block rounded-[6px] px-2 py-1.5 text-xs font-semibold text-[var(--accent-primary)] hover:bg-[var(--bg-subtle)]"
                >
                  + Register Business
                </Link>
              </div>
            </div>
          ) : null}
        </div>
      </div>

      {/* Scrollable Business-Type-Filtered Navigation */}
      <div className="flex-1 space-y-5 overflow-y-auto px-2.5 py-4">
        {renderTabGroup("Operations", coreTabs)}
        {renderTabGroup(`${meta.shortLabel} Modules`, verticalTabs)}
        {renderTabGroup("System", systemTabs)}
      </div>

      {/* Footer Controls */}
      <div className="space-y-2 border-t border-[var(--border-default)] p-3">
        <div className="flex items-center justify-between gap-2">
          <p className="truncate px-1 text-[11px] text-[var(--text-muted)]">{userEmail}</p>
          <ThemeToggle className="h-8 w-8" />
        </div>
        {isSuperAdmin ? (
          <Link
            href="/admin"
            className="flex h-8 items-center justify-between rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-card)] px-2.5 text-xs font-medium text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
          >
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5" strokeWidth={1.75} />
              <span>Platform Admin</span>
            </span>
            <span className="text-[10px] uppercase">Panel</span>
          </Link>
        ) : null}
        <button
          type="button"
          onClick={handleLogout}
          className="flex h-8 w-full items-center justify-between rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-card)] px-2.5 text-xs font-medium text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] cursor-pointer"
        >
          <span className="inline-flex items-center gap-1.5">
            <LogOut className="h-3.5 w-3.5" strokeWidth={1.75} />
            <span>Sign Out</span>
          </span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside className="no-print hidden h-screen sticky top-0 lg:block shrink-0">
        {sidebarContent}
      </aside>

      <div className="no-print flex items-center justify-between border-b border-[var(--border-default)] bg-[var(--bg-sidebar)] px-4 py-3 lg:hidden">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label="Toggle workspace navigation"
            className="inline-flex h-8 w-8 items-center justify-center rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-card)] text-[var(--text-primary)]"
          >
            {mobileOpen ? (
              <X className="h-4 w-4" strokeWidth={1.75} />
            ) : (
              <Menu className="h-4 w-4" strokeWidth={1.75} />
            )}
          </button>
          <div>
            <p className="text-xs font-bold text-[var(--text-primary)]">{workspace.name}</p>
            <p className="text-[11px] text-[var(--text-muted)]">{meta.shortLabel}</p>
          </div>
        </div>
        <ThemeToggle />
      </div>

      {mobileOpen ? (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div className="h-full">{sidebarContent}</div>
          <button
            type="button"
            aria-label="Close navigation"
            onClick={() => setMobileOpen(false)}
            className="flex-1 bg-black/30"
          />
        </div>
      ) : null}
    </>
  );
}
