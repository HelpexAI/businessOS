import { NextResponse } from "next/server";
import { z } from "zod";
import { withWorkspaceApi } from "@/lib/api/workspaceRoute";
import { updateExpense } from "@/lib/ledger/ledgerService";

const updateExpenseSchema = z.object({
  category: z.string().trim().min(1, "Category is required."),
  title: z.string().trim().optional().default(""),
  amountPkr: z.coerce.number().positive("Amount must be greater than 0."),
  account: z.enum(["CASH", "RAAST_BANK", "EASYPAISA_JAZZCASH"]).default("CASH"),
});

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ workspaceId: string; expenseId: string }> }
) {
  const { workspaceId, expenseId } = await params;
  return withWorkspaceApi(workspaceId, "expenses", async ({ workspace, db }) => {
    const body = await req.json();
    const parsed = updateExpenseSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed.", fieldErrors: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const updated = await updateExpense(db, {
      businessId: workspace.id,
      expenseId,
      ...parsed.data,
    });

    return NextResponse.json({
      expense: {
        id: updated.id,
        category: updated.category,
        title: updated.title,
        amount: Number(updated.amount),
        paymentMethod: updated.paymentMethod,
        expenseDate: updated.expenseDate.toISOString(),
      },
    });
  });
}
