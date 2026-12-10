import { NextResponse } from "next/server";
import { z } from "zod";
import { withWorkspaceApi } from "@/lib/api/workspaceRoute";

const updateItemSchema = z.object({
  sku: z.string().trim().optional().nullable(),
  barcode: z.string().trim().optional().nullable(),
  name: z.string().trim().min(1).optional(),
  category: z.string().trim().optional().nullable(),
  unit: z.string().trim().min(1).optional(),
  costPrice: z.coerce.number().min(0).optional(),
  salePrice: z.coerce.number().min(0).optional(),
  stockQty: z.coerce.number().min(0).optional(),
  reorderLevel: z.coerce.number().min(0).optional(),
});

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ workspaceId: string; itemId: string }> }
) {
  const { workspaceId, itemId } = await params;
  return withWorkspaceApi(workspaceId, "inventory", async ({ workspace, db }) => {
    const body = await req.json();
    const parsed = updateItemSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed.", fieldErrors: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const existing = await db.inventoryItem.findFirst({
      where: { id: itemId, businessId: workspace.id },
    });
    if (!existing) {
      return NextResponse.json({ error: "Item not found." }, { status: 404 });
    }

    const d = parsed.data;
    const updated = await db.inventoryItem.update({
      where: { id: existing.id },
      data: {
        ...(d.sku !== undefined ? { sku: d.sku || null } : {}),
        ...(d.barcode !== undefined ? { barcode: d.barcode || null } : {}),
        ...(d.name !== undefined ? { name: d.name } : {}),
        ...(d.category !== undefined ? { category: d.category || null } : {}),
        ...(d.unit !== undefined ? { unit: d.unit } : {}),
        ...(d.costPrice !== undefined ? { costPrice: d.costPrice } : {}),
        ...(d.salePrice !== undefined ? { salePrice: d.salePrice } : {}),
        ...(d.stockQty !== undefined ? { stockQty: d.stockQty } : {}),
        ...(d.reorderLevel !== undefined ? { reorderLevel: d.reorderLevel } : {}),
      },
    });

    return NextResponse.json({
      item: {
        id: updated.id,
        sku: updated.sku,
        barcode: updated.barcode,
        name: updated.name,
        category: updated.category,
        unit: updated.unit,
        costPrice: Number(updated.costPrice),
        salePrice: Number(updated.salePrice),
        stockQty: Number(updated.stockQty),
        reorderLevel: Number(updated.reorderLevel),
      },
    });
  });
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ workspaceId: string; itemId: string }> }
) {
  const { workspaceId, itemId } = await params;
  return withWorkspaceApi(workspaceId, "inventory", async ({ workspace, db }) => {
    const existing = await db.inventoryItem.findFirst({
      where: { id: itemId, businessId: workspace.id },
    });
    if (!existing) {
      return NextResponse.json({ error: "Item not found." }, { status: 404 });
    }

    await db.inventoryItem.update({
      where: { id: existing.id },
      data: { isActive: false },
    });

    return NextResponse.json({ ok: true });
  });
}
