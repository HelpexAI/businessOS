import { Suspense } from "react";
import Link from "next/link";
import {
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui";
import { requireWorkspaceAccess } from "@/lib/guards/workspaceGuard";
import { BUSINESS_TYPE_META } from "@/lib/navigation/workspaceTabs";

async function WorkspaceSectionContent({
  params,
}: {
  params: Promise<{ workspaceId: string; section: string }>;
}) {
  const { workspaceId, section } = await params;
  const { workspace, allowedTabs } = await requireWorkspaceAccess(workspaceId, section);
  const currentTab = allowedTabs.find(
    (t) => t.id === section || t.segment === section
  );
  const meta = BUSINESS_TYPE_META[workspace.businessType];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold tracking-tight text-[var(--text-primary)]">
              {currentTab?.label ?? section}
            </h1>
            <Badge tone="accent">{meta.shortLabel}</Badge>
          </div>
          <p className="mt-0.5 text-xs text-[var(--text-muted)]">
            {workspace.name} • Scoped by <code className="font-mono">businessId</code> ({workspace.id})
          </p>
        </div>

        <Link
          href={`/${workspace.id}/dashboard`}
          className="inline-flex h-9 items-center rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-card)] px-3 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
        >
          Back to Dashboard
        </Link>
      </div>

      <Card>
        <CardHeader>
          <div>
            <CardTitle>{currentTab?.label ?? section} Module Shell</CardTitle>
            <CardDescription>
              Authorized by requireWorkspaceAccess() and routed via getDbClient(&quot;{workspace.businessType}&quot;)
            </CardDescription>
          </div>
          <Badge tone="default">{(currentTab?.group ?? "core").toUpperCase()}</Badge>
        </CardHeader>
        <CardContent className="space-y-3 text-xs text-[var(--text-muted)]">
          <p>
            Access to <code className="font-mono">/{workspace.id}/{section}</code> is verified for{" "}
            <strong className="text-[var(--text-primary)]">{meta.label}</strong> and protected against
            cross-workspace bleed and disabled-tab overrides.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

export default function WorkspaceSectionPage({
  params,
}: {
  params: Promise<{ workspaceId: string; section: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="rounded-[12px] border border-[var(--border-default)] bg-[var(--bg-card)] p-6 text-xs text-[var(--text-muted)]">
          Loading module...
        </div>
      }
    >
      <WorkspaceSectionContent params={params} />
    </Suspense>
  );
}
