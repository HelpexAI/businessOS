import { Suspense } from "react";
import { ExpensesClient } from "@/components/workspace/ExpensesClient";
import { requireWorkspaceAccess } from "@/lib/guards/workspaceGuard";

async function ExpensesLoader({
  params,
}: {
  params: Promise<{ workspaceId: string }>;
}) {
  const { workspaceId } = await params;
  const { workspace, db } = await requireWorkspaceAccess(workspaceId, "expenses");

  const [expenses, distinctCats] = await Promise.all([
    db.expense.findMany({
      where: { businessId: workspace.id },
      orderBy: { expenseDate: "desc" },
      take: 100,
    }),
    db.expense.findMany({
      where: { businessId: workspace.id },
      select: { category: true },
      distinct: ["category"],
    }),
  ]);

  return (
    <ExpensesClient
      workspaceId={workspace.id}
      initialCategories={distinctCats.map((c) => c.category)}
      initialExpenses={expenses.map((e) => ({
        id: e.id,
        category: e.category,
        title: e.title,
        amount: Number(e.amount),
        paymentMethod: e.paymentMethod,
        expenseDate: e.expenseDate.toISOString(),
      }))}
    />
  );
}

export default function ExpensesPage({
  params,
}: {
  params: Promise<{ workspaceId: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="rounded-[12px] border border-[var(--border-default)] bg-[var(--bg-card)] p-6 text-xs text-[var(--text-muted)]">
          Loading expenses...
        </div>
      }
    >
      <ExpensesLoader params={params} />
    </Suspense>
  );
}
