import { Suspense } from "react";
import { getSession } from "@/lib/auth/session";
import { RegisterBusinessWizard } from "@/components/auth/RegisterBusinessWizard";
import type { BusinessType } from "@/generated/prisma/enums";

const VALID_TYPES = new Set<BusinessType>([
  "KIRYANA",
  "MEDICAL",
  "ELECTRONICS",
  "WHOLESALE",
  "REAL_ESTATE",
]);

async function RegisterBusinessLoader({
  searchParams,
}: {
  searchParams: Promise<{ type?: string }>;
}) {
  const [session, query] = await Promise.all([getSession(), searchParams]);
  const initialBusinessType =
    query.type && VALID_TYPES.has(query.type as BusinessType)
      ? (query.type as BusinessType)
      : "KIRYANA";

  return (
    <RegisterBusinessWizard
      initialUser={
        session
          ? {
              id: session.sub,
              email: session.email,
              fullName: session.fullName,
            }
          : null
      }
      initialBusinessType={initialBusinessType}
    />
  );
}

export default function RegisterBusinessPage({
  searchParams,
}: {
  searchParams: Promise<{ type?: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[var(--bg-page)] px-4 py-12 text-center text-xs text-[var(--text-muted)]">
          Loading registration wizard...
        </div>
      }
    >
      <RegisterBusinessLoader searchParams={searchParams} />
    </Suspense>
  );
}
