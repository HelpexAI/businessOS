import { Suspense } from "react";
import { InvoicesClient } from "@/components/workspace/InvoicesClient";
import { requireWorkspaceAccess } from "@/lib/guards/workspaceGuard";

async function InvoicesLoader({
  params,
}: {
  params: Promise<{ workspaceId: string }>;
}) {
  const { workspaceId } = await params;
  const { workspace, db } = await requireWorkspaceAccess(workspaceId, "invoices");

  const invoices = await db.invoice.findMany({
    where: { businessId: workspace.id },
    include: {
      party: { select: { name: true, phone: true } },
      items: true,
    },
    orderBy: { issueDate: "desc" },
  });

  return (
    <InvoicesClient
      workspaceId={workspace.id}
      businessType={workspace.businessType}
      workspaceName={workspace.name}
      workspaceCity={workspace.city}
      workspacePhone={workspace.phone}
      initialInvoices={invoices.map((inv) => ({
        id: inv.id,
        invoiceNo: inv.invoiceNo,
        invoiceType: inv.invoiceType,
        status: inv.status,
        issueDate: inv.issueDate.toISOString(),
        dueDate: inv.dueDate ? inv.dueDate.toISOString() : null,
        partyName: inv.party?.name ?? "Walk-in Client",
        partyPhone: inv.party?.phone ?? null,
        subtotal: Number(inv.subtotal),
        discountTotal: Number(inv.discountTotal),
        grandTotal: Number(inv.grandTotal),
        paidAmount: Number(inv.paidAmount),
        balanceDue: Number(inv.balanceDue),
        notes: inv.notes,
        items: inv.items.map((item) => ({
          id: item.id,
          description: item.description,
          quantity: Number(item.quantity),
          unitPrice: Number(item.unitPrice),
          lineTotal: Number(item.lineTotal),
        })),
      }))}
    />
  );
}

export default function InvoicesPage({
  params,
}: {
  params: Promise<{ workspaceId: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="rounded-[12px] border border-[var(--border-default)] bg-[var(--bg-card)] p-6 text-xs text-[var(--text-muted)]">
          Loading invoices...
        </div>
      }
    >
      <InvoicesLoader params={params} />
    </Suspense>
  );
}
