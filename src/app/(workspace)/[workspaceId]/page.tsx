import { Suspense } from "react";
import { redirect } from "next/navigation";

async function WorkspaceRedirect({
  params,
}: {
  params: Promise<{ workspaceId: string }>;
}) {
  const { workspaceId } = await params;
  return redirect(`/${workspaceId}/dashboard`);
}

export default function WorkspaceIndexPage({
  params,
}: {
  params: Promise<{ workspaceId: string }>;
}) {
  return (
    <Suspense fallback={null}>
      <WorkspaceRedirect params={params} />
    </Suspense>
  );
}
