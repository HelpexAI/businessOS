import React, { Suspense } from "react";
import { AdminSidebar } from "@/components/admin/AdminSidebar";
import { requirePlatformAdmin } from "@/lib/guards/adminGuard";

async function AdminShell({ children }: { children: React.ReactNode }) {
  const { session } = await requirePlatformAdmin();

  return (
    <div className="min-h-screen bg-[var(--bg-page)] text-[var(--text-primary)] lg:flex">
      <AdminSidebar adminEmail={session.email} />
      <main className="min-w-0 flex-1">
        <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">{children}</div>
      </main>
    </div>
  );
}

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[var(--bg-page)]" />}>
      <AdminShell>{children}</AdminShell>
    </Suspense>
  );
}
