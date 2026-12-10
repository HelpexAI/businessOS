import { NextResponse } from "next/server";
import { z } from "zod";
import { withWorkspaceApi } from "@/lib/api/workspaceRoute";

const adjustmentSchema = z.object({
  inventoryItemId: z.string().uuid("Select an inventory item."),
  reason: z.enum([
    "RATE_UPDATE",
    "DAMAGE",
    "EXPIRED",
    "SPOILAGE",
    "SHRINKAGE",
    "COUNT_CORRECTION",
    "OPENING_STOCK",
    "RETURN_TO_SHELF",
  ]),
  quantityDelta: z.coerce.number().default(0),
  newSalePrice: z.coerce.number().min(0).optional(),
  newCostPrice: z.coerce.number().min(0).optional(),
  notes: z.string().trim().optional(),
});

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ workspaceId: string }> }
) {
  const { workspaceId } = await params;
  return withWorkspaceApi(workspaceId, "adjustments", async ({ workspace, db }) => {
    const [adjustments, items] = await Promise.all([
      db.stockAdjustment.findMany({
        where: { businessId: workspace.id },
        orderBy: { createdAt: "desc" },
        take: 100,
      }),
      db.inventoryItem.findMany({
        where: { businessId: workspace.id, isActive: true },
        select: { id: true, name: true, stockQty: true, costPrice: true, salePrice: true, unit: true },
        orderBy: { name: "asc" },
      }),
    ]);

    const nameMap = new Map(items.map((i) => [i.id, i.name]));

    return NextResponse.json({
      adjustments: adjustments.map((a) => ({
        id: a.id,
        inventoryItemId: a.inventoryItemId,
        itemName: nameMap.get(a.inventoryItemId) ?? "Item",
        reason: a.reason,
        quantityDelta: Number(a.quantityDelta),
        previousStock: Number(a.previousStock),
        newStock: Number(a.newStock),
        notes: a.notes,
        adjustedBy: a.adjustedBy,
        createdAt: a.createdAt.toISOString(),
      })),
    });
  });
}

export async function POST(
  req: Request,
  { params }: { params: Promise<{ workspaceId: string }> }
) {
  const { workspaceId } = await params;
  return withWorkspaceApi(workspaceId, "adjustments", async ({ session, workspace, db }) => {
    const body = await req.json();
    const parsed = adjustmentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed.", fieldErrors: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const result = await db.$transaction(async (tx) => {
      const item = await tx.inventoryItem.findFirst({
        where: { id: d.inventoryItemId, businessId: workspace.id },
      });
      if (!item) {
        throw new Error("Inventory item not found in this workspace.");
      }

      const prevStock = Number(item.stockQty);
      const nextStock = Math.max(0, prevStock + d.quantityDelta);

      await tx.inventoryItem.update({
        where: { id: item.id },
        data: {
          stockQty: nextStock,
          ...(d.newSalePrice !== undefined ? { salePrice: d.newSalePrice } : {}),
          ...(d.newCostPrice !== undefined ? { costPrice: d.newCostPrice } : {}),
        },
      });

      const adjustment = await tx.stockAdjustment.create({
        data: {
          businessId: workspace.id,
          inventoryItemId: item.id,
          reason: d.reason,
          quantityDelta: nextStock - prevStock,
          previousStock: prevStock,
          newStock: nextStock,
          notes: d.notes || null,
          adjustedBy: session.fullName,
        },
      });

      return { adjustment, itemName: item.name };
    });

    return NextResponse.json(
      {
        adjustment: {
          id: result.adjustment.id,
          inventoryItemId: result.adjustment.inventoryItemId,
          itemName: result.itemName,
          reason: result.adjustment.reason,
          quantityDelta: Number(result.adjustment.quantityDelta),
          previousStock: Number(result.adjustment.previousStock),
          newStock: Number(result.adjustment.newStock),
          notes: result.adjustment.notes,
          adjustedBy: result.adjustment.adjustedBy,
          createdAt: result.adjustment.createdAt.toISOString(),
        },
      },
      { status: 201 }
    );
  });
}
