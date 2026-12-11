import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { ArrowLeft, ArrowRight, Check } from "lucide-react";
import { PublicFooter } from "@/components/public/PublicFooter";
import { PublicHeader } from "@/components/public/PublicHeader";
import {
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui";
import { getActivePublicBusinesses } from "@/lib/platform/businessTypeControls";
import {
  PUBLIC_BUSINESSES,
  PUBLIC_BUSINESS_BY_SLUG,
  type BusinessSlug,
} from "@/lib/public/businesses";

interface BusinessPageProps {
  params: Promise<{ type: string }>;
}

export function generateStaticParams() {
  return PUBLIC_BUSINESSES.map((business) => ({
    type: business.slug,
  }));
}

export async function generateMetadata({ params }: BusinessPageProps): Promise<Metadata> {
  const { type } = await params;
  const business = PUBLIC_BUSINESS_BY_SLUG[type as BusinessSlug];

  if (!business) {
    return {
      title: "Business Type | businessOS",
    };
  }

  return {
    title: `${business.name} — Free Operations & Ledger | businessOS`,
    description: business.heroSummary,
  };
}

async function BusinessTypeContent({
  params,
}: {
  params: Promise<{ type: string }>;
}) {
  await connection();
  const [{ type }, activeBusinesses] = await Promise.all([
    params,
    getActivePublicBusinesses(),
  ]);

  if (type === "kiryana") {
    const retailActive = activeBusinesses.some((item) => item.slug === "retail");
    if (!retailActive) {
      notFound();
    }
    redirect("/businesses/retail");
  }

  const business = activeBusinesses.find((item) => item.slug === type);
  if (!business) {
    notFound();
  }

  const otherBusinesses = activeBusinesses.filter((item) => item.slug !== business.slug);

  return (
    <div className="min-h-screen bg-[var(--bg-page)] text-[var(--text-primary)]">
      <PublicHeader activeBusinessSlug={business.slug} businesses={activeBusinesses} />

      <main>
        {/* Full-bleed Hero extending behind the floating pill header */}
        <section className="-mt-20 border-b border-[var(--border-default)] bg-[var(--bg-page)] pt-36 pb-16 sm:-mt-24 sm:pt-44 sm:pb-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="mb-6">
              <Link
                href="/#business-types"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-muted)] transition-colors hover:text-[var(--text-primary)]"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>All Business Types</span>
              </Link>
            </div>

            <div className="grid grid-cols-1 items-start gap-10 lg:grid-cols-12">
              <div className="lg:col-span-6">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center rounded-full border border-[var(--border-default)] bg-[var(--bg-card)] px-3 py-1 text-xs font-semibold text-[var(--accent-primary)]">
                    {business.name}
                  </span>
                  <span className="inline-flex items-center rounded-full border border-[var(--border-default)] bg-[var(--bg-card)] px-3 py-1 text-xs font-semibold text-[var(--semantic-positive)]">
                    Free
                  </span>
                </div>

                <h1 className="mt-4 text-[34px] font-semibold leading-[1.14] tracking-[-0.025em] text-[var(--text-primary)] sm:text-[42px]">
                  {business.headline}
                </h1>

                <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-[var(--text-muted)] sm:text-base">
                  {business.heroSummary}
                </p>

                <div className="mt-7 flex flex-wrap items-center gap-3">
                  <Link
                    href={`/register-business?type=${business.businessType}`}
                    className="inline-flex items-center justify-center gap-2 rounded-full bg-[var(--accent-primary)] px-6 py-3 text-sm font-semibold text-[var(--text-on-accent)] transition-colors hover:bg-[var(--accent-primary-hover)]"
                  >
                    <span>Start {business.name} Free</span>
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                  <Link
                    href="/login"
                    className="inline-flex items-center justify-center rounded-full border border-[var(--border-default)] bg-[var(--bg-card)] px-6 py-3 text-sm font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)]"
                  >
                    Login to Workspace
                  </Link>
                </div>

                <div className="mt-8 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {business.highlights.map((highlight) => (
                    <div
                      key={highlight}
                      className="flex items-start gap-2 rounded-xl border border-[var(--border-default)] bg-[var(--bg-card)] px-3.5 py-2.5 text-xs text-[var(--text-primary)]"
                    >
                      <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--semantic-positive)]" />
                      <span>{highlight}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Right Operational Showcase Card */}
              <div className="lg:col-span-6">
                <div className="relative overflow-hidden rounded-3xl border border-[#262E3A] bg-[#0F1B33] p-6 sm:p-8">
                  <svg
                    className="pointer-events-none absolute inset-0 h-full w-full opacity-30"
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
                    <span className="text-sm font-semibold text-[#E7ECF3]">
                      {business.snapshotTitle}
                    </span>
                    <span className="rounded-full border border-[#4FD1C5]/40 bg-[#4FD1C5]/15 px-3 py-0.5 text-[11px] font-semibold text-[#4FD1C5]">
                      Free Access
                    </span>
                  </div>

                  <div className="relative z-10 mt-5 space-y-3">
                    {business.snapshotKpis.map((kpi) => {
                      const toneClass =
                        kpi.tone === "positive"
                          ? "text-[#4FD1C5]"
                          : kpi.tone === "warning"
                            ? "text-[#F2A65A]"
                            : "text-[#E7ECF3]";
                      return (
                        <div
                          key={kpi.label}
                          className="flex items-center justify-between gap-4 rounded-xl border border-[#262E3A] bg-[#151A22] px-4 py-3.5"
                        >
                          <div>
                            <div className="text-xs font-medium text-[#98A3B3]">{kpi.label}</div>
                            <div className="mt-0.5 text-[11px] text-[#55627D]">{kpi.note}</div>
                          </div>
                          <div className={`text-xl font-semibold tabular-nums ${toneClass}`}>
                            {kpi.value}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="relative z-10 mt-5 rounded-xl border border-[#262E3A] bg-[#10141B] p-4">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-[#98A3B3]">
                      Workspace Scope
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-[#E7ECF3]">
                      Dedicated {business.name} modules enabled by default, with unified cash, bank,
                      khata, and daily expense tracking included at no cost.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Operational Workflows Table */}
        <section className="border-b border-[var(--border-default)] bg-[var(--bg-card)] py-14 sm:py-16">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="mb-6 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <div className="text-xs font-semibold uppercase tracking-wider text-[var(--accent-primary)]">
                  Operational Breakdown
                </div>
                <h2 className="mt-1 text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
                  Included {business.name} modules and ledger flow
                </h2>
              </div>
              <span className="text-xs font-semibold text-[var(--semantic-positive)]">
                All modules included Free
              </span>
            </div>

            <TableContainer className="bg-[var(--bg-page)]">
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="w-[220px]">Module / Area</TableHead>
                    <TableHead>What You Track</TableHead>
                    <TableHead>Stock &amp; Ledger Impact</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {business.workflows.map((row) => (
                    <TableRow key={row.area}>
                      <TableCell className="font-semibold text-[var(--text-primary)]">
                        {row.area}
                      </TableCell>
                      <TableCell className="text-[var(--text-muted)]">
                        {row.whatYouTrack}
                      </TableCell>
                      <TableCell className="text-[var(--text-primary)]">
                        {row.ledgerImpact}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          </div>
        </section>

        {/* Free Banner + Other Business Types */}
        <section className="bg-[var(--bg-page)] py-14 sm:py-16">
          <div className="mx-auto max-w-6xl space-y-12 px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col justify-between gap-5 rounded-3xl border border-[var(--border-default)] bg-[var(--bg-card)] p-7 sm:flex-row sm:items-center sm:p-8">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-[var(--text-primary)]">
                    {business.name} Workspace
                  </span>
                  <span className="rounded-full border border-[var(--border-default)] bg-[var(--bg-subtle)] px-2.5 py-0.5 text-xs font-semibold text-[var(--semantic-positive)]">
                    Free
                  </span>
                </div>
                <p className="mt-1.5 text-sm text-[var(--text-muted)]">
                  Create your {business.name} workspace with full access to POS, invoices, khata,
                  expenses, and transactions.
                </p>
              </div>
              <Link
                href={`/register-business?type=${business.businessType}`}
                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full bg-[var(--accent-primary)] px-6 py-3 text-sm font-semibold text-[var(--text-on-accent)] transition-colors hover:bg-[var(--accent-primary-hover)]"
              >
                <span>Get Started Free</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>

            {otherBusinesses.length > 0 ? (
              <div>
                <h2 className="text-lg font-semibold text-[var(--text-primary)]">
                  Explore other business types
                </h2>
                <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  {otherBusinesses.map((item) => (
                    <Link
                      key={item.slug}
                      href={`/businesses/${item.slug}`}
                      className="group flex flex-col justify-between rounded-2xl border border-[var(--border-default)] bg-[var(--bg-card)] p-5 transition-colors hover:border-[var(--accent-primary)]"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-semibold text-[var(--text-primary)] group-hover:text-[var(--accent-primary)]">
                            {item.name}
                          </span>
                          <span className="text-xs font-semibold text-[var(--semantic-positive)]">
                            Free
                          </span>
                        </div>
                        <p className="mt-2 text-xs leading-relaxed text-[var(--text-muted)]">
                          {item.shortNavSummary}
                        </p>
                      </div>
                      <span className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent-primary)]">
                        <span>View details</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </span>
                    </Link>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        </section>
      </main>

      <PublicFooter businesses={activeBusinesses} />
    </div>
  );
}

export default function BusinessTypePage({ params }: BusinessPageProps) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[var(--bg-page)]" />}>
      <BusinessTypeContent params={params} />
    </Suspense>
  );
}
