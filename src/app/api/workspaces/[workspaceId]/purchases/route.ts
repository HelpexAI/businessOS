import { NextResponse } from "next/server";
import { z } from "zod";
import { withWorkspaceApi } from "@/lib/api/workspaceRoute";
import { postPropertyPurchase, postPurchase } from "@/lib/ledger/ledgerService";

const createPurchaseSchema = z.object({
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

const createPropertyPurchaseSchema = z.object({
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

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ workspaceId: string }> }
) {
  const { workspaceId } = await params;
  return withWorkspaceApi(workspaceId, "purchases", async ({ workspace, db }) => {
    const [purchases, propertyUnits] = await Promise.all([
      db.purchase.findMany({
        where: { businessId: workspace.id },
        include: {
          party: { select: { id: true, name: true } },
          items: true,
        },
        orderBy: { purchasedAt: "desc" },
        take: 100,
      }),
      workspace.businessType === "REAL_ESTATE"
        ? db.propertyUnit.findMany({
            where: { businessId: workspace.id, purchaseId: { not: null } },
          })
        : Promise.resolve([]),
    ]);

    const propByPurchase = new Map(
      propertyUnits
        .filter((u) => u.purchaseId)
        .map((u) => [u.purchaseId as string, u])
    );

    return NextResponse.json({
      purchases: purchases.map((p) => {
        const linkedProp = propByPurchase.get(p.id);
        return {
          id: p.id,
          billNo: p.billNo,
          status: p.status,
          partyId: p.partyId,
          vendorName: p.party?.name ?? "Supplier",
          grandTotal: Number(p.grandTotal),
          paidAmount: Number(p.paidAmount),
          balancePayable: Math.max(0, Number(p.grandTotal) - Number(p.paidAmount)),
          purchasedAt: p.purchasedAt.toISOString(),
          itemCount: p.items.length,
          notes: p.notes,
          items: p.items.map((item) => ({
            inventoryItemId: item.inventoryItemId ?? "",
            itemName: item.itemName,
            quantity: Number(item.quantity),
            unitCost: Number(item.unitCost),
          })),
          propertyUnit: linkedProp
            ? {
                id: linkedProp.id,
                projectName: linkedProp.projectName,
                unitCode: linkedProp.unitCode,
                unitType: linkedProp.unitType,
                areaSize: linkedProp.areaSize,
                salePrice: linkedProp.salePrice ? Number(linkedProp.salePrice) : null,
                monthlyRent: linkedProp.monthlyRent
                  ? Number(linkedProp.monthlyRent)
                  : null,
              }
            : null,
        };
      }),
    });
  });
}

export async function POST(
  req: Request,
  { params }: { params: Promise<{ workspaceId: string }> }
) {
  const { workspaceId } = await params;
  return withWorkspaceApi(workspaceId, "purchases", async ({ workspace, db }) => {
    const body = await req.json();

    if (workspace.businessType === "REAL_ESTATE" || body?.mode === "REAL_ESTATE_PROPERTY") {
      const parsed = createPropertyPurchaseSchema.safeParse({
        ...body,
        mode: "REAL_ESTATE_PROPERTY",
      });
      if (!parsed.success) {
        return NextResponse.json(
          { error: "Validation failed.", fieldErrors: parsed.error.flatten().fieldErrors },
          { status: 400 }
        );
      }

      const purchase = await postPropertyPurchase(db, {
        businessId: workspace.id,
        ...parsed.data,
      });

      return NextResponse.json(
        {
          purchase: {
            id: purchase.id,
            billNo: purchase.billNo,
            grandTotal: Number(purchase.grandTotal),
            paidAmount: Number(purchase.paidAmount),
          },
        },
        { status: 201 }
      );
    }

    const parsed = createPurchaseSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed.", fieldErrors: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const purchase = await postPurchase(db, {
      businessId: workspace.id,
      ...parsed.data,
    });

    return NextResponse.json(
      {
        purchase: {
          id: purchase.id,
          billNo: purchase.billNo,
          grandTotal: Number(purchase.grandTotal),
          paidAmount: Number(purchase.paidAmount),
        },
      },
      { status: 201 }
    );
  });
}
