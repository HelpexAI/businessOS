import { Suspense } from "react";
import { TransactionsClient } from "@/components/workspace/TransactionsClient";
import { requireWorkspaceAccess } from "@/lib/guards/workspaceGuard";

async function TransactionsLoader({
  params,
}: {
  params: Promise<{ workspaceId: string }>;
}) {
  const { workspaceId } = await params;
  const { workspace, db } = await requireWorkspaceAccess(
    workspaceId,
    "transactions"
  );

  const transactions = await db.transaction.findMany({
    where: { businessId: workspace.id },
    include: { party: { select: { name: true } } },
    orderBy: { occurredAt: "desc" },
    take: 300,
  });

  return (
    <TransactionsClient
      workspaceId={workspace.id}
      initialTransactions={transactions.map((tx) => ({
        id: tx.id,
        txnCode: tx.txnCode,
        occurredAt: tx.occurredAt.toISOString(),
        source: tx.source,
        partyName: tx.party?.name ?? tx.partyName ?? "Counter",
        referenceNo: tx.referenceNo,
        description: tx.description,
        account: tx.account,
        direction: tx.direction,
        amount: Number(tx.amount),
      }))}
    />
  );
}

export default function TransactionsPage({
  params,
}: {
  params: Promise<{ workspaceId: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="rounded-[12px] border border-[var(--border-default)] bg-[var(--bg-card)] p-6 text-xs text-[var(--text-muted)]">
          Loading transactions ledger...
        </div>
      }
    >
      <TransactionsLoader params={params} />
    </Suspense>
  );
}
