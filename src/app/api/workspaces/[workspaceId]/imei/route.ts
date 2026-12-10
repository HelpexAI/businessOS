import { NextResponse } from "next/server";
import { z } from "zod";
import { withWorkspaceApi } from "@/lib/api/workspaceRoute";

const createImeiSchema = z.object({
  inventoryItemId: z.string().uuid().optional().or(z.literal("")),
  brandModel: z.string().trim().min(1, "Brand & model is required."),
  imeiOrSerial: z.string().trim().min(4, "IMEI or serial number is required."),
  secondaryImei: z.string().trim().optional(),
  warrantyMonths: z.coerce.number().int().min(0).default(12),
  salePrice: z.coerce.number().min(0).default(0),
});

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ workspaceId: string }> }
) {
  const { workspaceId } = await params;
  return withWorkspaceApi(workspaceId, "imei", async ({ workspace, db }) => {
    const serials = await db.deviceSerial.findMany({
      where: { businessId: workspace.id },
      orderBy: { createdAt: "desc" },
      take: 150,
    });

    return NextResponse.json({
      serials: serials.map((s) => ({
        id: s.id,
        imeiOrSerial: s.imeiOrSerial,
        secondaryImei: s.secondaryImei,
        brandModel: s.brandModel,
        warrantyMonths: s.warrantyMonths,
        warrantyEndsAt: s.warrantyEndsAt ? s.warrantyEndsAt.toISOString() : null,
        status: s.status,
        createdAt: s.createdAt.toISOString(),
      })),
    });
  });
}

export async function POST(
  req: Request,
  { params }: { params: Promise<{ workspaceId: string }> }
) {
  const { workspaceId } = await params;
  return withWorkspaceApi(workspaceId, "imei", async ({ workspace, db }) => {
    const body = await req.json();
    const parsed = createImeiSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed.", fieldErrors: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const warrantyEndsAt =
      d.warrantyMonths > 0
        ? new Date(Date.now() + d.warrantyMonths * 30 * 24 * 60 * 60 * 1000)
        : null;

    const serial = await db.$transaction(async (tx) => {
      let itemId = d.inventoryItemId || "";
      if (!itemId) {
        const createdItem = await tx.inventoryItem.create({
          data: {
            businessId: workspace.id,
            name: d.brandModel,
            category: "Devices",
            unit: "PCS",
            salePrice: d.salePrice,
            stockQty: 1,
          },
        });
        itemId = createdItem.id;
      }

      return tx.deviceSerial.create({
        data: {
          businessId: workspace.id,
          inventoryItemId: itemId,
          imeiOrSerial: d.imeiOrSerial,
          secondaryImei: d.secondaryImei || null,
          brandModel: d.brandModel,
          warrantyMonths: d.warrantyMonths,
          warrantyEndsAt,
          status: "IN_STOCK",
        },
      });
    });

    return NextResponse.json({ id: serial.id }, { status: 201 });
  });
}

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ workspaceId: string }> }
) {
  const { workspaceId } = await params;
  return withWorkspaceApi(workspaceId, "imei", async ({ workspace, db }) => {
    const body = await req.json();
    const schema = z.object({
      id: z.string().uuid(),
      status: z.enum(["IN_STOCK", "SOLD", "ON_INSTALLMENT", "IN_REPAIR", "RETURNED"]),
    });
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid status." }, { status: 400 });
    }
    await db.deviceSerial.updateMany({
      where: { id: parsed.data.id, businessId: workspace.id },
      data: { status: parsed.data.status },
    });
    return NextResponse.json({ ok: true });
  });
}
