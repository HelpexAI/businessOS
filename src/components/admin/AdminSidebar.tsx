"use client";

import React, { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import {
  Building2,
  CreditCard,
  Database,
  LayoutDashboard,
  LogOut,
  Menu,
  ShieldCheck,
  SlidersHorizontal,
  Users,
  X,
} from "lucide-react";
import { ThemeToggle } from "@/components/theme/ThemeProvider";
import { useAutoRefreshOnFocus } from "@/hooks/useAutoRefreshOnFocus";

const ADMIN_NAV_ITEMS = [
  { href: "/admin/overview", matchPrefix: "/admin", label: "Overview", icon: LayoutDashboard, exactOrOverview: true },
  { href: "/admin/workspaces", matchPrefix: "/admin/workspaces", label: "Workspaces", icon: Building2, exactOrOverview: false },
  { href: "/admin/users", matchPrefix: "/admin/users", label: "Users", icon: Users, exactOrOverview: false },
  { href: "/admin/subscriptions", matchPrefix: "/admin/subscriptions", label: "Subscriptions", icon: CreditCard, exactOrOverview: false },
  { href: "/admin/tab-controls", matchPrefix: "/admin/tab-controls", label: "Controls", icon: SlidersHorizontal, exactOrOverview: false },
  { href: "/admin/db-migration", matchPrefix: "/admin/db-migration", label: "DB & Migration", icon: Database, exactOrOverview: false },
] as const;

export function AdminSidebar({ adminEmail }: { adminEmail: string }) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);

  useAutoRefreshOnFocus();

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/admin");
    router.refresh();
  };

  const sidebarBody = (
    <div className="flex h-full w-[220px] flex-col border-r border-[var(--border-default)] bg-[var(--bg-sidebar)]">
      <div className="border-b border-[var(--border-default)] p-3.5">
        <div className="flex items-center justify-between">
          <Link
            href="/admin"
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
          <span className="inline-flex items-center gap-1 rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-accent-soft)] px-1.5 py-0.5 text-[10px] font-semibold uppercase text-[var(--accent-primary)]">
            <ShieldCheck className="h-3 w-3" strokeWidth={2} />
            Admin
          </span>
        </div>
        <p className="mt-1.5 truncate text-[11px] text-[var(--text-muted)]">
          Platform Control Plane
        </p>
      </div>

      <div className="flex-1 space-y-1 overflow-y-auto px-2.5 py-4">
        <p className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
          Platform Console
        </p>
        <nav className="space-y-0.5">
          {ADMIN_NAV_ITEMS.map((item) => {
            const active = item.exactOrOverview
              ? pathname === "/admin" || pathname === "/admin/overview"
              : pathname.startsWith(item.matchPrefix);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                prefetch={false}
                onClick={() => {
                  setMobileOpen(false);
                  if (pathname === item.href) {
                    router.refresh();
                  }
                }}
                className={`flex h-9 items-center gap-2.5 rounded-[8px] px-2.5 text-[13px] font-medium transition-colors ${
                  active
                    ? "border border-[var(--border-default)] bg-[var(--bg-accent-soft)] font-semibold text-[var(--accent-primary)]"
                    : "border border-transparent text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="space-y-2 border-t border-[var(--border-default)] p-3">
        <div className="flex items-center justify-between gap-2">
          <p className="truncate px-1 text-[11px] text-[var(--text-muted)]">{adminEmail}</p>
          <ThemeToggle className="h-8 w-8" />
        </div>
        <Link
          href="/login"
          className="flex h-8 items-center justify-between rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-card)] px-2.5 text-xs font-medium text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
        >
          <span>Business Switcher</span>
        </Link>
        <button
          type="button"
          onClick={handleLogout}
          className="flex h-8 w-full items-center gap-1.5 rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-card)] px-2.5 text-xs font-medium text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] cursor-pointer"
        >
          <LogOut className="h-3.5 w-3.5" strokeWidth={1.75} />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden h-screen sticky top-0 lg:block shrink-0">
        {sidebarBody}
      </aside>

      <div className="flex items-center justify-between border-b border-[var(--border-default)] bg-[var(--bg-sidebar)] px-4 py-3 lg:hidden">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label="Toggle admin navigation"
            className="inline-flex h-8 w-8 items-center justify-center rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-card)]"
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
          <span className="text-xs font-bold">businessOS Admin</span>
        </div>
        <ThemeToggle />
      </div>

      {mobileOpen ? (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div className="h-full">{sidebarBody}</div>
          <button
            type="button"
            aria-label="Close admin menu"
            onClick={() => setMobileOpen(false)}
            className="flex-1 bg-black/30"
          />
        </div>
      ) : null}
    </>
  );
}
