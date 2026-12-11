import Link from "next/link";
import Image from "next/image";
import {
  PUBLIC_BUSINESSES,
  type PublicBusinessDefinition,
} from "@/lib/public/businesses";

export function PublicFooter({
  businesses = PUBLIC_BUSINESSES,
}: {
  businesses?: readonly PublicBusinessDefinition[];
}) {
  return (
    <footer className="border-t border-[var(--border-default)] bg-[var(--bg-card)] pt-14 pb-10">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
          <div className="flex flex-col justify-between lg:col-span-4">
            <div>
              <Link href="/" className="inline-flex items-center gap-2.5">
                <Image
                  src="/logo.png"
                  alt="businessOS logo"
                  width={36}
                  height={36}
                  className="h-9 w-9 shrink-0 rounded-[10px] object-cover"
                />
                <div className="flex flex-col leading-none">
                  <span className="text-base font-bold tracking-tight text-[var(--text-primary)]">
                    business<span className="text-[var(--accent-primary)]">OS</span>
                  </span>
                  <span className="text-[9px] font-bold uppercase tracking-[0.18em] text-[var(--text-muted)]">
                    DAILY LEDGER
                  </span>
                </div>
              </Link>
              <p className="mt-6 max-w-xs text-2xl font-bold leading-[1.2] tracking-[-0.025em] text-[var(--text-primary)] sm:text-[26px]">
                Built for accurate daily sales, stock, khata, and cash flow.
              </p>
            </div>
            <p className="mt-6 text-xs font-semibold text-[var(--semantic-positive)]">
              Free across all supported business types
            </p>
          </div>

          <div className="space-y-8 lg:col-span-5">
            <div>
              <div className="border-b border-[var(--border-default)] pb-2.5 text-xs font-bold uppercase tracking-wider text-[var(--text-primary)]">
                Business Types
              </div>
              <ul className="mt-4 grid grid-cols-1 gap-x-8 gap-y-2.5 text-sm text-[var(--text-muted)] sm:grid-cols-2">
                {businesses.map((biz) => (
                  <li key={biz.slug}>
                    <Link
                      href={`/businesses/${biz.slug}`}
                      className="transition-colors hover:text-[var(--accent-primary)]"
                    >
                      {biz.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <div className="border-b border-[var(--border-default)] pb-2.5 text-xs font-bold uppercase tracking-wider text-[var(--text-primary)]">
                Account Access
              </div>
              <div className="mt-4 grid grid-cols-1 gap-4 text-sm text-[var(--text-muted)] sm:grid-cols-2">
                <Link
                  href="/register-business"
                  className="font-medium transition-colors hover:text-[var(--accent-primary)]"
                >
                  Get Started Free
                </Link>
                <Link
                  href="/login"
                  className="font-medium transition-colors hover:text-[var(--accent-primary)]"
                >
                  Sign In to Business
                </Link>
              </div>
            </div>
          </div>

          <div className="lg:col-span-3">
            <div className="border-b border-[var(--border-default)] pb-2.5 text-xs font-bold uppercase tracking-wider text-[var(--text-primary)]">
              Platform
            </div>
            <ul className="mt-4 space-y-2.5 text-sm text-[var(--text-muted)]">
              <li>
                <Link
                  href="/"
                  className="transition-colors hover:text-[var(--accent-primary)]"
                >
                  Home
                </Link>
              </li>
              <li>
                <Link
                  href="/#workflow"
                  className="transition-colors hover:text-[var(--accent-primary)]"
                >
                  Core Operations
                </Link>
              </li>
              <li>
                <Link
                  href="/#business-types"
                  className="transition-colors hover:text-[var(--accent-primary)]"
                >
                  Multiple Types of Businesses
                </Link>
              </li>
              <li>
                <Link
                  href="/#faq"
                  className="transition-colors hover:text-[var(--accent-primary)]"
                >
                  Frequently Asked Questions
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-col items-center justify-between gap-4 border-t border-[var(--border-default)] pt-6 text-xs text-[var(--text-muted)] sm:flex-row">
          <p>© 2026 businessOS. Free daily business ledger.</p>
          <div className="flex items-center gap-6">
            <span>Free Access</span>
            <span>No Commissions</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
