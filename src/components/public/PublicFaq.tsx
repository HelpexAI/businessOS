"use client";

import React, { useState } from "react";
import { Minus, Plus } from "lucide-react";
import {
  PUBLIC_BUSINESSES,
  type PublicBusinessDefinition,
} from "@/lib/public/businesses";

export function PublicFaq({
  businesses = PUBLIC_BUSINESSES,
}: {
  businesses?: readonly PublicBusinessDefinition[];
}) {
  const [openIdx, setOpenIdx] = useState<number | null>(0);
  const namesList =
    businesses.length > 0
      ? businesses.map((b) => b.name).join(", ")
      : "currently active business verticals";

  const faqItems = [
    {
      q: "Is businessOS free to use across all active business types?",
      a: `Yes. Active supported business types — ${namesList} — are Free with no monthly fees or per-bill commissions.`,
    },
    {
      q: "Which business types are available on businessOS?",
      a: `businessOS supports multiple types of businesses with tailored screens for each trade: ${namesList}.`,
    },
    {
      q: "How do sales, stock, and customer or supplier khata stay accurate?",
      a: "Every completed POS bill, invoice, purchase bill, batch intake, and expense posts atomically to inventory, party balances, and the Money In / Money Out transaction ledger.",
    },
    {
      q: "Can we print 80mm thermal receipts and A4 invoices?",
      a: "Yes. Counter POS supports fast 80mm thermal and A4 receipts with keyboard shortcuts, while the Invoices module supports formal printable A4 bills and partial payment collection.",
    },
    {
      q: "Can staff members work with limited permissions?",
      a: "Yes. Business owners can add cashiers, storekeepers, recovery agents, or managers and enable only the operational permissions needed for their role.",
    },
  ];

  return (
    <div id="faq" className="w-full">
      <h2 className="text-3xl font-bold tracking-[-0.025em] text-[var(--text-primary)] sm:text-4xl">
        Frequently asked questions
      </h2>
      <div className="mt-8 border-t border-[var(--border-default)]">
        {faqItems.map((item, idx) => {
          const isOpen = openIdx === idx;
          return (
            <div key={item.q} className="border-b border-[var(--border-default)]">
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => setOpenIdx(isOpen ? null : idx)}
                className="flex w-full items-center justify-between gap-4 py-5 text-left text-base font-semibold text-[var(--text-primary)] transition-colors hover:text-[var(--accent-primary)] focus:outline-none sm:text-[17px] cursor-pointer"
              >
                <span>{item.q}</span>
                {isOpen ? (
                  <Minus className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
                ) : (
                  <Plus className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
                )}
              </button>
              {isOpen ? (
                <div className="pb-5 pr-8 text-sm leading-relaxed text-[var(--text-muted)] sm:text-[15px]">
                  {item.a}
                </div>
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}
