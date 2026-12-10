import { NextResponse } from "next/server";
import { z } from "zod";
import { withWorkspaceApi } from "@/lib/api/workspaceRoute";
import { updateCompletedPosSale } from "@/lib/ledger/ledgerService";

const updatePosSchema = z.object({
  partyId: z.string().uuid().optional().nullable(),
  paymentMode: z
    .enum(["CASH", "RAAST_BANK", "EASYPAISA_JAZZCASH", "UDHAAR", "SPLIT"])
    .default("CASH"),
  discountPkr: z.coerce.number().min(0).default(0),
  cashReceivedPkr: z.coerce.number().min(0).default(0),
  splitLegs: z
    .array(
      z.object({
        account: z.enum(["CASH", "RAAST_BANK", "EASYPAISA_JAZZCASH"]),
        amountPkr: z.coerce.number().min(0),
      })
    )
    .optional(),
  receiptFormat: z.enum(["THERMAL_80MM", "A4"]).default("THERMAL_80MM"),
  notes: z.string().trim().optional(),
  items: z
    .array(
      z.object({
        inventoryItemId: z.string().uuid().optional().nullable(),
        itemName: z.string().trim().min(1),
        unit: z.string().trim().default("PCS"),
        quantity: z.coerce.number().positive(),
        unitPrice: z.coerce.number().min(0),
        costPrice: z.coerce.number().min(0).optional(),
      })
    )
    .min(1, "Add at least one item to the bill."),
});

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ workspaceId: string; saleId: string }> }
) {
  const { workspaceId, saleId } = await params;
  return withWorkspaceApi(workspaceId, "pos", async ({ workspace, db }) => {
    const body = await req.json();
    const parsed = updatePosSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Invalid POS update payload.",
          fieldErrors: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const sale = await updateCompletedPosSale(db, {
      businessId: workspace.id,
      saleId,
      ...parsed.data,
    });

    return NextResponse.json({
      sale: {
        id: sale.id,
        receiptNo: sale.receiptNo,
        status: sale.status,
        grandTotal: Number(sale.grandTotal),
        paidAmount: Number(sale.paidAmount),
        changeAmount: Number(sale.changeAmount),
        soldAt: sale.soldAt.toISOString(),
        receiptData: sale.receiptData,
      },
    });
  });
}
