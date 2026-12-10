import { NextResponse } from "next/server";
import { z } from "zod";
import { withWorkspaceApi } from "@/lib/api/workspaceRoute";
import { postExpense } from "@/lib/ledger/ledgerService";

const createExpenseSchema = z.object({
  category: z.string().trim().min(1, "Category is required."),
  title: z.string().trim().optional().default(""),
  amountPkr: z.coerce.number().positive("Amount must be greater than 0."),
  account: z.enum(["CASH", "RAAST_BANK", "EASYPAISA_JAZZCASH"]).default("CASH"),
  expenseDate: z.string().optional(),
});

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ workspaceId: string }> }
) {
  const { workspaceId } = await params;
  return withWorkspaceApi(workspaceId, "expenses", async ({ workspace, db }) => {
    const expenses = await db.expense.findMany({
      where: { businessId: workspace.id },
      orderBy: { expenseDate: "desc" },
      take: 100,
    });

    return NextResponse.json({
      expenses: expenses.map((e) => ({
        id: e.id,
        category: e.category,
        title: e.title,
        amount: Number(e.amount),
        paymentMethod: e.paymentMethod,
        expenseDate: e.expenseDate.toISOString(),
      })),
    });
  });
}

export async function POST(
  req: Request,
  { params }: { params: Promise<{ workspaceId: string }> }
) {
  const { workspaceId } = await params;
  return withWorkspaceApi(workspaceId, "expenses", async ({ workspace, db }) => {
    const body = await req.json();
    const parsed = createExpenseSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed.", fieldErrors: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const expense = await postExpense(db, {
      businessId: workspace.id,
      category: d.category,
      title: d.title,
      amountPkr: d.amountPkr,
      account: d.account,
      expenseDate: d.expenseDate ? new Date(d.expenseDate) : undefined,
    });

    return NextResponse.json(
      {
        expense: {
          id: expense.id,
          category: expense.category,
          title: expense.title,
          amount: Number(expense.amount),
          paymentMethod: expense.paymentMethod,
          expenseDate: expense.expenseDate.toISOString(),
        },
      },
      { status: 201 }
    );
  });
}
