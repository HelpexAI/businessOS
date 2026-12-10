import { NextResponse } from "next/server";
import { withWorkspaceApi } from "@/lib/api/workspaceRoute";
import { deleteInvoice } from "@/lib/ledger/ledgerService";

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ workspaceId: string; invoiceId: string }> }
) {
  const { workspaceId, invoiceId } = await params;
  return withWorkspaceApi(workspaceId, "invoices", async ({ workspace, db }) => {
    const result = await deleteInvoice(db, {
      businessId: workspace.id,
      invoiceId,
    });
    return NextResponse.json({ deleted: true, ...result });
  });
}
