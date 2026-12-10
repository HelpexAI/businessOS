import { NextResponse } from "next/server";
import { z } from "zod";
import { withWorkspaceApi } from "@/lib/api/workspaceRoute";

const createItemSchema = z.object({
  sku: z.string().trim().optional().or(z.literal("")),
  barcode: z.string().trim().optional().or(z.literal("")),
  name: z.string().trim().min(1, "Item name is required."),
  category: z.string().trim().optional().or(z.literal("")),
  unit: z.string().trim().min(1).default("PCS"),
  costPrice: z.coerce.number().min(0, "Cost price cannot be negative."),
  salePrice: z.coerce.number().min(0, "Sale price cannot be negative."),
  stockQty: z.coerce.number().min(0, "Stock cannot be negative.").default(0),
  reorderLevel: z.coerce.number().min(0).default(5),
});

export async function GET(
  req: Request,
  { params }: { params: Promise<{ workspaceId: string }> }
) {
  const { workspaceId } = await params;
  return withWorkspaceApi(workspaceId, "inventory", async ({ workspace, db }) => {
    const { searchParams } = new URL(req.url);
    const q = searchParams.get("q")?.trim() ?? "";
    const category = searchParams.get("category")?.trim() ?? "";
    const stockFilter = searchParams.get("status")?.trim() ?? "";

    const items = await db.inventoryItem.findMany({
      where: {
        businessId: workspace.id,
        isActive: true,
        ...(category ? { category } : {}),
        ...(q
          ? {
              OR: [
                { name: { contains: q, mode: "insensitive" } },
                { sku: { contains: q, mode: "insensitive" } },
                { barcode: { contains: q, mode: "insensitive" } },
              ],
            }
          : {}),
      },
      orderBy: { name: "asc" },
    });

    const filtered = items.filter((item) => {
      const qty = Number(item.stockQty);
      const reorder = Number(item.reorderLevel);
      if (stockFilter === "OUT") return qty <= 0;
      if (stockFilter === "LOW") return qty > 0 && qty <= reorder;
      if (stockFilter === "IN_STOCK") return qty > reorder;
      return true;
    });

    return NextResponse.json({
      items: filtered.map((item) => ({
        id: item.id,
        sku: item.sku,
        barcode: item.barcode,
        name: item.name,
        category: item.category,
        unit: item.unit,
        costPrice: Number(item.costPrice),
        salePrice: Number(item.salePrice),
        stockQty: Number(item.stockQty),
        reorderLevel: Number(item.reorderLevel),
      })),
    });
  });
}

export async function POST(
  req: Request,
  { params }: { params: Promise<{ workspaceId: string }> }
) {
  const { workspaceId } = await params;
  return withWorkspaceApi(workspaceId, "inventory", async ({ workspace, db }) => {
    const body = await req.json();
    const parsed = createItemSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed.", fieldErrors: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const created = await db.inventoryItem.create({
      data: {
        businessId: workspace.id,
        sku: d.sku || null,
        barcode: d.barcode || null,
        name: d.name,
        category: d.category || null,
        unit: d.unit,
        costPrice: d.costPrice,
        salePrice: d.salePrice,
        stockQty: d.stockQty,
        reorderLevel: d.reorderLevel,
      },
    });

    return NextResponse.json(
      {
        item: {
          id: created.id,
          sku: created.sku,
          barcode: created.barcode,
          name: created.name,
          category: created.category,
          unit: created.unit,
          costPrice: Number(created.costPrice),
          salePrice: Number(created.salePrice),
          stockQty: Number(created.stockQty),
          reorderLevel: Number(created.reorderLevel),
        },
      },
      { status: 201 }
    );
  });
}
