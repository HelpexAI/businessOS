import { NextResponse } from "next/server";
import { z } from "zod";
import { withWorkspaceApi } from "@/lib/api/workspaceRoute";
import { recordPurchasePayment } from "@/lib/ledger/ledgerService";

const payPurchaseSchema = z.object({
  amountPkr: z.coerce.number().positive("Payment amount must be greater than 0."),
  account: z.enum(["CASH", "RAAST_BANK", "EASYPAISA_JAZZCASH"]).default("CASH"),
  notes: z.string().trim().optional(),
});

export async function POST(
  req: Request,
  { params }: { params: Promise<{ workspaceId: string; purchaseId: string }> }
) {
  const { workspaceId, purchaseId } = await params;
  return withWorkspaceApi(workspaceId, "purchases", async ({ workspace, db }) => {
    const body = await req.json();
    const parsed = payPurchaseSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed.", fieldErrors: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const updated = await recordPurchasePayment(db, {
      businessId: workspace.id,
      purchaseId,
      ...parsed.data,
    });

    return NextResponse.json({
      purchase: {
        id: updated.id,
        status: updated.status,
        paidAmount: Number(updated.paidAmount),
      },
    });
  });
}
