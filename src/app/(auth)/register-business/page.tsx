import { Suspense } from "react";
import { getSession } from "@/lib/auth/session";
import { RegisterBusinessWizard } from "@/components/auth/RegisterBusinessWizard";
import { getActiveBusinessTypes } from "@/lib/platform/businessTypeControls";
import type { BusinessType } from "@/generated/prisma/enums";

async function RegisterBusinessLoader({
  searchParams,
}: {
  searchParams: Promise<{ type?: string }>;
}) {
  const [session, query, availableBusinessTypes] = await Promise.all([
    getSession(),
    searchParams,
    getActiveBusinessTypes(),
  ]);

  const requestedType = query.type as BusinessType | undefined;
  const initialBusinessType: BusinessType =
    requestedType && availableBusinessTypes.includes(requestedType)
      ? requestedType
      : (availableBusinessTypes[0] ?? "KIRYANA");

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
      availableBusinessTypes={availableBusinessTypes}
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
