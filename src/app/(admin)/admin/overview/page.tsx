import { Suspense } from "react";
import { AdminOverviewView } from "@/components/admin/AdminOverviewView";

export default function AdminOverviewPage() {
  return (
    <Suspense
      fallback={
        <div className="rounded-[12px] border border-[var(--border-default)] bg-[var(--bg-card)] p-6 text-xs text-[var(--text-muted)]">
          Loading platform overview...
        </div>
      }
    >
      <AdminOverviewView />
    </Suspense>
  );
}
