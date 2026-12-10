import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import { getUserWorkspaces, type UserWorkspaceRecord } from "@/lib/auth/workspaces";
import { LoginWorkspaceClient } from "@/components/auth/LoginWorkspaceClient";

async function LoginPageLoader() {
  const session = await getSession();
  let workspaces: UserWorkspaceRecord[] = [];

  if (session) {
    try {
      workspaces = await getUserWorkspaces(session.sub);
    } catch {
      workspaces = [];
    }

    if (session.isSuperAdmin && workspaces.length === 0) {
      redirect("/admin");
    }

    if (workspaces.length === 1) {
      redirect(`/${workspaces[0].id}/dashboard`);
    }
  }

  return (
    <LoginWorkspaceClient
      initialUser={
        session
          ? {
              id: session.sub,
              email: session.email,
              fullName: session.fullName,
              isSuperAdmin: session.isSuperAdmin,
            }
          : null
      }
      initialWorkspaces={workspaces}
    />
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[var(--bg-page)] px-4 py-12 text-center text-xs text-[var(--text-muted)]">
          Loading sign in...
        </div>
      }
    >
      <LoginPageLoader />
    </Suspense>
  );
}
