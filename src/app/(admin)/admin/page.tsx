import { Suspense } from "react";
import { AdminLoginClient } from "@/components/admin/AdminLoginClient";
import { AdminOverviewView } from "@/components/admin/AdminOverviewView";
import { getSession } from "@/lib/auth/session";
import { getOptionalPlatformAdmin } from "@/lib/guards/adminGuard";

async function AdminRootLoader() {
  const adminCtx = await getOptionalPlatformAdmin();

  if (!adminCtx) {
    const session = await getSession();
    return <AdminLoginClient currentUserEmail={session?.email ?? null} />;
  }

  return <AdminOverviewView />;
}

export default function AdminPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[var(--bg-page)] px-4 py-12 text-center text-xs text-[var(--text-muted)]">
          Loading admin console...
        </div>
      }
    >
      <AdminRootLoader />
    </Suspense>
  );
}
