"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowRight, ChevronDown, Menu, X } from "lucide-react";
import { ThemeToggle } from "@/components/theme/ThemeProvider";
import {
  PUBLIC_BUSINESSES,
  type BusinessSlug,
  type PublicBusinessDefinition,
} from "@/lib/public/businesses";

export function PublicHeader({
  activeBusinessSlug,
  businesses = PUBLIC_BUSINESSES,
}: {
  activeBusinessSlug?: BusinessSlug;
  businesses?: readonly PublicBusinessDefinition[];
}) {
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setDropdownOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        if (dropdownOpen) {
          setDropdownOpen(false);
          triggerRef.current?.focus();
        }
        if (mobileMenuOpen) {
          setMobileMenuOpen(false);
        }
      }
    };

    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [dropdownOpen, mobileMenuOpen]);

  const handleTriggerKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setDropdownOpen(true);
    }
  };

  return (
    <header className="sticky top-0 z-50 w-full px-4 pt-3 sm:px-6 sm:pt-4 lg:px-8 pointer-events-none">
      <div className="pointer-events-auto mx-auto flex max-w-6xl items-center justify-between rounded-full border border-[var(--border-default)] bg-[var(--bg-card)]/95 px-4 py-2 backdrop-blur-xl sm:px-6 sm:py-2.5">
        <Link href="/" className="group flex items-center gap-2.5 focus:outline-none">
          <Image
            src="/logo.png"
            alt="businessOS logo"
            width={36}
            height={36}
            className="h-9 w-9 shrink-0 rounded-[10px] object-cover"
            priority
          />
          <div className="flex flex-col leading-none">
            <span className="text-base font-bold tracking-tight text-[var(--text-primary)] sm:text-lg">
              business<span className="text-[var(--accent-primary)]">OS</span>
            </span>
            <span className="text-[9px] font-bold uppercase tracking-[0.18em] text-[var(--text-muted)]">
              DAILY LEDGER
            </span>
          </div>
        </Link>

        <nav className="hidden items-center gap-7 md:flex">
          <Link
            href="/"
            className={`text-sm font-medium transition-colors ${
              !activeBusinessSlug
                ? "font-semibold text-[var(--accent-primary)]"
                : "text-[var(--text-muted)] hover:text-[var(--accent-primary)]"
            }`}
          >
            Home
          </Link>

          {/* Business Dropdown */}
          <div ref={dropdownRef} className="relative">
            <button
              ref={triggerRef}
              type="button"
              aria-expanded={dropdownOpen}
              aria-haspopup="menu"
              onClick={() => setDropdownOpen((prev) => !prev)}
              onKeyDown={handleTriggerKeyDown}
              className={`inline-flex items-center gap-1.5 py-1.5 text-sm font-medium transition-colors cursor-pointer ${
                dropdownOpen || activeBusinessSlug
                  ? "font-semibold text-[var(--accent-primary)]"
                  : "text-[var(--text-muted)] hover:text-[var(--accent-primary)]"
              }`}
            >
              <span>Business</span>
              <ChevronDown
                className={`h-3.5 w-3.5 transition-transform duration-200 ${
                  dropdownOpen ? "rotate-180" : ""
                }`}
                strokeWidth={2}
              />
            </button>

            {dropdownOpen ? (
              <div
                role="menu"
                aria-label="Business types"
                className="absolute left-0 top-[calc(100%+12px)] z-50 w-80 rounded-[16px] border border-[var(--border-default)] bg-[var(--bg-card)] p-2"
              >
                <div className="mb-1 flex items-center justify-between px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                  <span>Multiple Types of Businesses</span>
                  <span className="text-[var(--semantic-positive)]">Free</span>
                </div>
                <div className="space-y-0.5">
                  {businesses.length === 0 ? (
                    <p className="px-3 py-2 text-xs text-[var(--text-muted)]">
                      No business types currently enabled.
                    </p>
                  ) : (
                    businesses.map((biz) => {
                      const active = activeBusinessSlug === biz.slug;
                      return (
                        <Link
                          key={biz.slug}
                          href={`/businesses/${biz.slug}`}
                          role="menuitem"
                          onClick={() => setDropdownOpen(false)}
                          className={`block rounded-[10px] border px-3 py-2 transition-colors ${
                            active
                              ? "border-[var(--border-default)] bg-[var(--bg-accent-soft)]"
                              : "border-transparent hover:border-[var(--border-default)] hover:bg-[var(--bg-subtle)]"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className={`text-xs font-semibold ${
                                active
                                  ? "text-[var(--accent-primary)]"
                                  : "text-[var(--text-primary)]"
                              }`}
                            >
                              {biz.name}
                            </span>
                            <span className="text-[11px] font-semibold text-[var(--semantic-positive)]">
                              Free
                            </span>
                          </div>
                          <p className="mt-0.5 text-[11px] font-normal leading-snug text-[var(--text-muted)]">
                            {biz.shortNavSummary}
                          </p>
                        </Link>
                      );
                    })
                  )}
                </div>
              </div>
            ) : null}
          </div>

          <Link
            href="/#workflow"
            className="text-sm font-medium text-[var(--text-muted)] transition-colors hover:text-[var(--accent-primary)]"
          >
            Workflow
          </Link>
          <Link
            href="/#faq"
            className="text-sm font-medium text-[var(--text-muted)] transition-colors hover:text-[var(--accent-primary)]"
          >
            FAQ
          </Link>
        </nav>

        <div className="flex items-center gap-2 sm:gap-2.5">
          <ThemeToggle className="hidden sm:inline-flex" />
          <Link
            href="/login"
            className="hidden sm:inline-flex items-center justify-center rounded-full border border-[var(--border-default)] bg-[var(--bg-card)] px-4 py-2 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)] sm:text-sm"
          >
            Login
          </Link>
          <Link
            href="/register-business"
            className="inline-flex items-center justify-center gap-1.5 rounded-full bg-[var(--accent-primary)] px-4 py-2 text-xs font-semibold text-[var(--text-on-accent)] transition-colors hover:bg-[var(--accent-primary-hover)] sm:px-5 sm:py-2.5 sm:text-sm"
          >
            <span>Get Started</span>
            <ArrowRight className="h-3.5 w-3.5" strokeWidth={2} />
          </Link>
          <button
            type="button"
            aria-label="Open menu"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border-default)] bg-[var(--bg-subtle)] text-[var(--text-primary)] md:hidden cursor-pointer"
          >
            {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen ? (
        <div className="pointer-events-auto mx-auto mt-2 max-w-6xl rounded-[16px] border border-[var(--border-default)] bg-[var(--bg-card)] p-4 md:hidden">
          <div className="space-y-3">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
              Business Types (Free)
            </p>
            <div className="space-y-1.5">
              {businesses.length === 0 ? (
                <p className="text-xs text-[var(--text-muted)]">
                  No business types currently enabled.
                </p>
              ) : (
                businesses.map((biz) => (
                  <Link
                    key={biz.slug}
                    href={`/businesses/${biz.slug}`}
                    onClick={() => setMobileMenuOpen(false)}
                    className="block rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-subtle)] px-3 py-2"
                  >
                    <div className="flex items-center justify-between text-xs font-semibold text-[var(--text-primary)]">
                      <span>{biz.name}</span>
                      <span className="text-[var(--semantic-positive)]">Free</span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                      {biz.shortNavSummary}
                    </p>
                  </Link>
                ))
              )}
            </div>

            <div className="flex items-center justify-between border-t border-[var(--border-default)] pt-3">
              <div className="flex items-center gap-4 text-xs font-semibold text-[var(--text-muted)]">
                <Link href="/#workflow" onClick={() => setMobileMenuOpen(false)}>
                  Workflow
                </Link>
                <Link href="/#faq" onClick={() => setMobileMenuOpen(false)}>
                  FAQ
                </Link>
                <Link href="/login" onClick={() => setMobileMenuOpen(false)}>
                  Login
                </Link>
              </div>
              <ThemeToggle />
            </div>
          </div>
        </div>
      ) : null}
    </header>
  );
}
