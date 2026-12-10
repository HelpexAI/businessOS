import { NextResponse } from "next/server";
import { z } from "zod";
import { withWorkspaceApi } from "@/lib/api/workspaceRoute";
import { recordInvoicePayment } from "@/lib/ledger/ledgerService";

const paySchema = z.object({
  amountPkr: z.coerce.number().positive("Payment amount must be greater than 0."),
  account: z.enum(["CASH", "RAAST_BANK", "EASYPAISA_JAZZCASH"]).default("CASH"),
  notes: z.string().trim().optional(),
});

export async function POST(
  req: Request,
  { params }: { params: Promise<{ workspaceId: string; invoiceId: string }> }
) {
  const { workspaceId, invoiceId } = await params;
  return withWorkspaceApi(workspaceId, "invoices", async ({ workspace, db }) => {
    const body = await req.json();
    const parsed = paySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed.", fieldErrors: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const updated = await recordInvoicePayment(db, {
      businessId: workspace.id,
      invoiceId,
      amountPkr: parsed.data.amountPkr,
      account: parsed.data.account,
      notes: parsed.data.notes,
    });

    return NextResponse.json({
      invoice: {
        id: updated.id,
        status: updated.status,
        paidAmount: Number(updated.paidAmount),
        balanceDue: Number(updated.balanceDue),
      },
    });
  });
}
