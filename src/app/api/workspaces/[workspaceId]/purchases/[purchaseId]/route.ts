import { NextResponse } from "next/server";
import { z } from "zod";
import { withWorkspaceApi } from "@/lib/api/workspaceRoute";
import {
  deletePurchase,
  updatePropertyPurchase,
  updatePurchase,
} from "@/lib/ledger/ledgerService";

const updatePurchaseSchema = z.object({
  partyId: z.string().uuid("Select a valid vendor."),
  paidNowPkr: z.coerce.number().min(0).default(0),
  account: z.enum(["CASH", "RAAST_BANK", "EASYPAISA_JAZZCASH"]).default("CASH"),
  notes: z.string().trim().optional(),
  items: z
    .array(
      z.object({
        inventoryItemId: z.string().uuid().optional().nullable(),
        itemName: z.string().trim().min(1),
        unit: z.string().trim().optional(),
        category: z.string().trim().optional(),
        quantity: z.coerce.number().positive(),
        unitCost: z.coerce.number().min(0),
        salePrice: z.coerce.number().min(0).optional(),
      })
    )
    .min(1, "Add at least one purchase item."),
});

const updatePropertyPurchaseSchema = z.object({
  mode: z.literal("REAL_ESTATE_PROPERTY"),
  partyId: z.string().uuid("Select a valid seller."),
  projectName: z.string().trim().min(1, "Project / Society is required."),
  unitCode: z.string().trim().min(1, "Unit / Plot # is required."),
  unitType: z.enum(["SHOP", "APARTMENT", "HOUSE", "PLOT", "OFFICE", "WAREHOUSE"]),
  areaSize: z.string().trim().optional(),
  purchasePricePkr: z.coerce.number().positive("Purchase price must be greater than 0."),
  expectedSalePricePkr: z.coerce.number().min(0).optional().nullable(),
  expectedMonthlyRentPkr: z.coerce.number().min(0).optional().nullable(),
  paidNowPkr: z.coerce.number().min(0).default(0),
  account: z.enum(["CASH", "RAAST_BANK", "EASYPAISA_JAZZCASH"]).default("CASH"),
  notes: z.string().trim().optional(),
});

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ workspaceId: string; purchaseId: string }> }
) {
  const { workspaceId, purchaseId } = await params;
  return withWorkspaceApi(workspaceId, "purchases", async ({ workspace, db }) => {
    const body = await req.json();

    if (workspace.businessType === "REAL_ESTATE" || body?.mode === "REAL_ESTATE_PROPERTY") {
      const parsed = updatePropertyPurchaseSchema.safeParse({
        ...body,
        mode: "REAL_ESTATE_PROPERTY",
      });
      if (!parsed.success) {
        return NextResponse.json(
          { error: "Validation failed.", fieldErrors: parsed.error.flatten().fieldErrors },
          { status: 400 }
        );
      }

      const updated = await updatePropertyPurchase(db, {
        businessId: workspace.id,
        purchaseId,
        ...parsed.data,
      });

      return NextResponse.json({
        purchase: {
          id: updated.id,
          billNo: updated.billNo,
          grandTotal: Number(updated.grandTotal),
          paidAmount: Number(updated.paidAmount),
        },
      });
    }

    const parsed = updatePurchaseSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed.", fieldErrors: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const updated = await updatePurchase(db, {
      businessId: workspace.id,
      purchaseId,
      ...parsed.data,
    });

    return NextResponse.json({
      purchase: {
        id: updated.id,
        billNo: updated.billNo,
        grandTotal: Number(updated.grandTotal),
        paidAmount: Number(updated.paidAmount),
      },
    });
  });
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ workspaceId: string; purchaseId: string }> }
) {
  const { workspaceId, purchaseId } = await params;
  return withWorkspaceApi(workspaceId, "purchases", async ({ workspace, db }) => {
    const result = await deletePurchase(db, {
      businessId: workspace.id,
      purchaseId,
    });
    return NextResponse.json({ deleted: true, ...result });
  });
}
