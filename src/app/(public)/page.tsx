import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import {
  ArrowRight,
  Building2,
  Check,
  FileSpreadsheet,
  FlaskConical,
  Layers,
  ReceiptText,
  ShoppingBasket,
  Smartphone,
  Wallet,
  Warehouse,
} from "lucide-react";
import { PublicFaq } from "@/components/public/PublicFaq";
import { PublicFooter } from "@/components/public/PublicFooter";
import { PublicHeader } from "@/components/public/PublicHeader";
import { getActivePublicBusinesses } from "@/lib/platform/businessTypeControls";
import type { BusinessSlug } from "@/lib/public/businesses";

const CORE_OPERATIONS = [
  {
    icon: ReceiptText,
    title: "Counter & Invoice Billing",
    description:
      "Fast POS checkout with 80mm thermal receipts and formal A4 invoices with paid vs. balance due tracking.",
  },
  {
    icon: FileSpreadsheet,
    title: "Stock & Ledger Accuracy",
    description:
      "Purchases, sales, returns, and batch adjustments update stock quantities and daily totals together.",
  },
  {
    icon: Layers,
    title: "Customer & Supplier Khata",
    description:
      "Track party receivables and payables cleanly, record recoveries, and settle outstanding balances.",
  },
  {
    icon: Wallet,
    title: "Expense & Cash Visibility",
    description:
      "Every payment across cash, Raast/bank, or EasyPaisa/JazzCash is logged in one money-in/money-out ledger.",
  },
] as const;

const BUSINESS_ICONS: Record<BusinessSlug, typeof ShoppingBasket> = {
  retail: ShoppingBasket,
  medical: FlaskConical,
  electronics: Smartphone,
  wholesale: Warehouse,
  "real-estate": Building2,
};

function getBentoSpanClass(index: number, total: number): string {
  if (total <= 1) return "lg:col-span-6";
  if (total === 2 || total === 4) return "lg:col-span-3";
  if (total === 3) return "lg:col-span-2";
  return index < 3 ? "lg:col-span-2" : "lg:col-span-3";
}

async function PublicHomeContent() {
  await connection();
  const activeBusinesses = await getActivePublicBusinesses();

  return (
    <div className="min-h-screen bg-[var(--bg-page)] text-[var(--text-primary)]">
      <PublicHeader businesses={activeBusinesses} />

      <main>
        {/* Full-bleed Hero extending behind the floating pill header */}
        <section className="-mt-20 border-b border-[var(--border-default)] bg-[var(--bg-page)] pt-36 pb-20 sm:-mt-24 sm:pt-44 sm:pb-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12 lg:gap-10">
              <div className="lg:col-span-6">
                <div className="inline-flex items-center gap-2 rounded-full border border-[var(--border-default)] bg-[var(--bg-card)] px-3.5 py-1 text-xs font-semibold text-[var(--accent-primary)]">
                  <span>Free Daily Ledger for Multiple Types of Businesses</span>
                </div>

                <h1 className="mt-5 text-[34px] font-semibold leading-[1.12] tracking-[-0.03em] text-[var(--text-primary)] sm:text-[46px] lg:text-[50px]">
                  Daily sales, stock, and khata built to stay accurate.
                </h1>

                <p className="mt-5 max-w-xl text-[15px] leading-relaxed text-[var(--text-muted)] sm:text-base">
                  Run counter POS, customer and vendor khata, invoices, expenses, and clear
                  money-in/money-out records across multiple types of businesses. Every module
                  is ready to use and <span className="font-semibold text-[var(--text-primary)]">Free</span>.
                </p>

                <div className="mt-8 flex flex-wrap items-center gap-3">
                  <Link
                    href="/register-business"
                    className="inline-flex items-center justify-center gap-2 rounded-full bg-[var(--accent-primary)] px-6 py-3 text-sm font-semibold text-[var(--text-on-accent)] transition-colors hover:bg-[var(--accent-primary-hover)]"
                  >
                    <span>Get Started Free</span>
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                  <a
                    href="#business-types"
                    className="inline-flex items-center justify-center gap-2 rounded-full border border-[var(--border-default)] bg-[var(--bg-card)] px-6 py-3 text-sm font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)]"
                  >
                    <span>Explore Business Types</span>
                    <ArrowRight className="h-4 w-4 text-[var(--text-muted)]" />
                  </a>
                </div>
              </div>

              {/* Right Operational Showcase Card */}
              <div className="lg:col-span-6">
                <div className="relative overflow-hidden rounded-3xl border border-[#262E3A] bg-[#0F1B33] p-6 sm:p-8">
                  <svg
                    className="pointer-events-none absolute inset-0 h-full w-full opacity-35"
                    viewBox="0 0 600 420"
                    fill="none"
                    preserveAspectRatio="none"
                    aria-hidden="true"
                  >
                    <path
                      d="M-40 310 C 120 220, 260 360, 420 220 C 510 140, 580 150, 640 110"
                      stroke="#4FD1C5"
                      strokeOpacity="0.45"
                      strokeWidth="2"
                    />
                    <path
                      d="M-20 350 C 140 260, 290 390, 460 250 C 540 185, 600 185, 650 155"
                      stroke="#98A3B3"
                      strokeOpacity="0.25"
                      strokeWidth="1.5"
                    />
                  </svg>

                  <div className="relative z-10 flex items-center justify-between border-b border-[#262E3A] pb-3.5">
                    <div className="flex items-center gap-2">
                      <span className="h-2.5 w-2.5 rounded-full bg-[#55627D]" />
                      <span className="h-2.5 w-2.5 rounded-full bg-[#55627D]" />
                      <span className="h-2.5 w-2.5 rounded-full bg-[#4FD1C5]" />
                      <span className="ml-2 text-xs font-semibold tracking-wide text-[#98A3B3]">
                        businessOS / live-register
                      </span>
                    </div>
                    <span className="rounded-full border border-[#4FD1C5]/40 bg-[#4FD1C5]/15 px-3 py-0.5 text-[11px] font-semibold text-[#4FD1C5]">
                      Free Access
                    </span>
                  </div>

                  <div className="relative z-10 mt-6 grid grid-cols-1 items-end gap-5 sm:grid-cols-12">
                    <div className="sm:col-span-6">
                      <span className="inline-flex items-center rounded-full border border-[#262E3A] bg-[#151A22] px-2.5 py-1 text-[11px] font-semibold text-[#98A3B3]">
                        POS, Stock &amp; Khata Synced
                      </span>
                      <h2 className="mt-3 text-xl font-semibold leading-snug text-[#E7ECF3] sm:text-2xl">
                        Every sale updates stock, cash, and party balances.
                      </h2>
                      <p className="mt-2 text-xs leading-relaxed text-[#98A3B3]">
                        Thermal receipts, A4 invoices, supplier bills, and expense tracking recorded
                        in one consistent daily ledger.
                      </p>
                      <div className="mt-4">
                        <Link
                          href="/register-business"
                          className="inline-flex items-center gap-1.5 rounded-full bg-[#4FD1C5] px-4 py-1.5 text-xs font-semibold text-[#0C0F14] transition-colors hover:bg-[#3FC1B5]"
                        >
                          <span>Create Free Workspace</span>
                          <ArrowRight className="h-3.5 w-3.5" />
                        </Link>
                      </div>
                    </div>

                    <div className="space-y-2.5 sm:col-span-6">
                      <div className="rounded-xl border border-[#262E3A] bg-[#151A22] p-3.5">
                        <div className="flex items-center justify-between text-[11px] text-[#98A3B3]">
                          <span className="font-medium">Today&apos;s Sales</span>
                          <span className="font-semibold text-[#4FD1C5]">POS + Invoices</span>
                        </div>
                        <div className="mt-1 text-xl font-semibold tabular-nums text-[#E7ECF3]">
                          Rs. 142,800
                        </div>
                      </div>

                      <div className="rounded-xl border border-[#262E3A] bg-[#151A22] p-3.5">
                        <div className="flex items-center justify-between text-[11px] text-[#98A3B3]">
                          <span className="font-medium">Khata Due</span>
                          <span className="font-semibold text-[#F2A65A]">Receivable</span>
                        </div>
                        <div className="mt-1 text-xl font-semibold tabular-nums text-[#E7ECF3]">
                          Rs. 38,400
                        </div>
                      </div>

                      <div className="rounded-xl border border-[#262E3A] bg-[#151A22] p-3.5">
                        <div className="flex items-center justify-between text-[11px] text-[#98A3B3]">
                          <span className="font-medium">Net Cash</span>
                          <span className="font-semibold text-[#4FD1C5]">Money In - Out</span>
                        </div>
                        <div className="mt-1 text-xl font-semibold tabular-nums text-[#E7ECF3]">
                          Rs. 94,150
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Core Operations Workflow Strip */}
        <section
          id="workflow"
          className="border-b border-[var(--border-default)] bg-[var(--bg-card)] py-12"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="mb-8 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <div className="text-xs font-semibold uppercase tracking-wider text-[var(--accent-primary)]">
                  Core Workflow
                </div>
                <h2 className="mt-1 text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
                  One consistent ledger across every operation
                </h2>
              </div>
              <p className="max-w-md text-sm text-[var(--text-muted)]">
                Built for speed at the counter and clarity at closing time.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {CORE_OPERATIONS.map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.title}
                    className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-page)] p-5"
                  >
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border-default)] bg-[var(--bg-card)] text-[var(--accent-primary)]">
                      <Icon className="h-5 w-5" />
                    </div>
                    <h3 className="mt-4 text-sm font-semibold text-[var(--text-primary)]">
                      {item.title}
                    </h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-muted)]">
                      {item.description}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Multiple Types of Businesses Bento Section */}
        <section
          id="business-types"
          className="border-b border-[var(--border-default)] bg-[var(--bg-page)] py-16 sm:py-20"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-2xl text-center">
              <div className="inline-flex items-center rounded-full border border-[var(--border-default)] bg-[var(--bg-card)] px-3.5 py-1 text-xs font-semibold text-[var(--accent-primary)]">
                Industry-Tailored Workflows
              </div>
              <h2 className="mt-3 text-[28px] font-semibold tracking-[-0.025em] text-[var(--text-primary)] sm:text-[34px]">
                Built for multiple types of businesses
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-[var(--text-muted)] sm:text-base">
                Pick the business type you operate. Each workspace opens with tailored screens,
                reports, and inventory controls — completely Free.
              </p>
            </div>

            {activeBusinesses.length === 0 ? (
              <div className="mt-12 rounded-3xl border border-[var(--border-default)] bg-[var(--bg-card)] p-8 text-center">
                <p className="text-sm font-semibold text-[var(--text-primary)]">
                  No business types are currently open for onboarding.
                </p>
                <p className="mt-1 text-xs text-[var(--text-muted)]">
                  Please check back later or sign in if you manage an active account.
                </p>
              </div>
            ) : (
              <div className="mt-12 grid grid-cols-1 gap-6 lg:grid-cols-6">
                {activeBusinesses.map((biz, index) => {
                  const Icon = BUSINESS_ICONS[biz.slug];
                  const spanClass = getBentoSpanClass(index, activeBusinesses.length);
                  return (
                    <div
                      key={biz.slug}
                      className={`${spanClass} flex flex-col justify-between rounded-3xl border border-[var(--border-default)] bg-[var(--bg-card)] p-6 sm:p-7 transition-colors hover:border-[var(--accent-primary)]`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-3">
                          <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[var(--border-default)] bg-[var(--bg-subtle)] text-[var(--accent-primary)]">
                            <Icon className="h-6 w-6" />
                          </div>
                          <span className="rounded-full border border-[var(--border-default)] bg-[var(--bg-subtle)] px-3 py-1 text-xs font-semibold text-[var(--semantic-positive)]">
                            Free
                          </span>
                        </div>

                        <h3 className="mt-5 text-xl font-semibold text-[var(--text-primary)]">
                          {biz.name}
                        </h3>
                        <p className="mt-2 text-sm leading-relaxed text-[var(--text-muted)]">
                          {biz.cardSummary}
                        </p>

                        <div className="mt-5 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-subtle)] p-4">
                          <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--accent-primary)]">
                            Included Capabilities
                          </div>
                          <ul className="mt-3 space-y-2 text-xs text-[var(--text-primary)]">
                            {biz.highlights.slice(0, 4).map((highlight) => (
                              <li key={highlight} className="flex items-start gap-2">
                                <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--semantic-positive)]" />
                                <span>{highlight}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      </div>

                      <div className="mt-6 flex items-center justify-between gap-3 border-t border-[var(--border-default)] pt-5">
                        <Link
                          href={`/businesses/${biz.slug}`}
                          className="inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-[var(--accent-primary)] px-4 py-2.5 text-xs font-semibold text-[var(--text-on-accent)] transition-colors hover:bg-[var(--accent-primary-hover)]"
                        >
                          <span>Explore {biz.name}</span>
                          <ArrowRight className="h-3.5 w-3.5" />
                        </Link>
                        <Link
                          href={`/register-business?type=${biz.businessType}`}
                          className="inline-flex items-center justify-center rounded-full border border-[var(--border-default)] bg-[var(--bg-page)] px-4 py-2.5 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)]"
                        >
                          Start
                        </Link>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* FAQ Accordion */}
        <section
          id="faq"
          className="border-b border-[var(--border-default)] bg-[var(--bg-card)] py-16 sm:py-20"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <PublicFaq businesses={activeBusinesses} />
          </div>
        </section>

        {/* Free Access CTA Band */}
        <section id="free-access" className="bg-[var(--bg-page)] py-16 sm:py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col justify-between gap-6 rounded-3xl border border-[var(--border-default)] bg-[var(--bg-card)] p-8 sm:p-10 lg:flex-row lg:items-center">
              <div className="max-w-2xl">
                <span className="inline-flex items-center rounded-full border border-[var(--border-default)] bg-[var(--bg-subtle)] px-3 py-1 text-xs font-semibold text-[var(--semantic-positive)]">
                  100% Free Access
                </span>
                <h2 className="mt-3 text-2xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-3xl">
                  Ready to set up your business workspace?
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-[var(--text-muted)]">
                  Create your account, select your business type, and start recording sales, stock,
                  khata balances, invoices, and daily expenses right away — free of charge.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <Link
                  href="/register-business"
                  className="inline-flex items-center justify-center gap-2 rounded-full bg-[var(--accent-primary)] px-6 py-3 text-sm font-semibold text-[var(--text-on-accent)] transition-colors hover:bg-[var(--accent-primary-hover)]"
                >
                  <span>Get Started Free</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/login"
                  className="inline-flex items-center justify-center rounded-full border border-[var(--border-default)] bg-[var(--bg-page)] px-6 py-3 text-sm font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)]"
                >
                  Sign In
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      <PublicFooter businesses={activeBusinesses} />
    </div>
  );
}

export default function PublicHomePage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[var(--bg-page)]" />}>
      <PublicHomeContent />
    </Suspense>
  );
}
