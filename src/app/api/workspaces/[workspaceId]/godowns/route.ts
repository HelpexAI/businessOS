import { NextResponse } from "next/server";
import { z } from "zod";
import { withWorkspaceApi } from "@/lib/api/workspaceRoute";

const createGodownSchema = z.object({
  action: z.literal("CREATE_GODOWN"),
  name: z.string().trim().min(1),
  code: z.string().trim().min(1),
  location: z.string().trim().optional(),
  managerName: z.string().trim().optional(),
});

const createTransferSchema = z.object({
  action: z.literal("CREATE_TRANSFER"),
  fromGodownId: z.string().uuid(),
  toGodownId: z.string().uuid(),
  inventoryItemId: z.string().uuid(),
  quantity: z.coerce.number().positive(),
  status: z.enum(["PENDING", "IN_TRANSIT", "RECEIVED", "CANCELLED"]).default("IN_TRANSIT"),
  notes: z.string().trim().optional(),
});

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ workspaceId: string }> }
) {
  const { workspaceId } = await params;
  return withWorkspaceApi(workspaceId, "godowns", async ({ workspace, db }) => {
    const [godowns, transfers, items] = await Promise.all([
      db.godown.findMany({
        where: { businessId: workspace.id, isActive: true },
        orderBy: { name: "asc" },
      }),
      db.stockTransfer.findMany({
        where: { businessId: workspace.id },
        orderBy: { transferredAt: "desc" },
        take: 50,
      }),
      db.inventoryItem.findMany({
        where: { businessId: workspace.id, isActive: true },
        select: { id: true, name: true },
      }),
    ]);

    const godownMap = new Map(godowns.map((g) => [g.id, g.name]));
    const itemMap = new Map(items.map((i) => [i.id, i.name]));

    return NextResponse.json({
      godowns: godowns.map((g) => ({
        id: g.id,
        name: g.name,
        code: g.code,
        location: g.location,
        managerName: g.managerName,
      })),
      transfers: transfers.map((t) => ({
        id: t.id,
        fromGodownName: godownMap.get(t.fromGodownId) ?? "Godown",
        toGodownName: godownMap.get(t.toGodownId) ?? "Destination",
        itemName: itemMap.get(t.inventoryItemId) ?? "Item",
        quantity: Number(t.quantity),
        status: t.status,
        transferredAt: t.transferredAt.toISOString(),
        notes: t.notes,
      })),
    });
  });
}

export async function POST(
  req: Request,
  { params }: { params: Promise<{ workspaceId: string }> }
) {
  const { workspaceId } = await params;
  return withWorkspaceApi(workspaceId, "godowns", async ({ workspace, db }) => {
    const body = await req.json();

    if (body.action === "CREATE_GODOWN") {
      const parsed = createGodownSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json({ error: "Invalid godown fields." }, { status: 400 });
      }
      const g = await db.godown.create({
        data: {
          businessId: workspace.id,
          name: parsed.data.name,
          code: parsed.data.code.toUpperCase(),
          location: parsed.data.location || null,
          managerName: parsed.data.managerName || null,
        },
      });
      return NextResponse.json({ godown: g }, { status: 201 });
    }

    const parsed = createTransferSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid transfer fields." }, { status: 400 });
    }
    if (parsed.data.fromGodownId === parsed.data.toGodownId) {
      return NextResponse.json(
        { error: "Source and destination godowns must differ." },
        { status: 400 }
      );
    }

    const transfer = await db.stockTransfer.create({
      data: {
        businessId: workspace.id,
        fromGodownId: parsed.data.fromGodownId,
        toGodownId: parsed.data.toGodownId,
        inventoryItemId: parsed.data.inventoryItemId,
        quantity: parsed.data.quantity,
        status: parsed.data.status,
        notes: parsed.data.notes || null,
      },
    });
    return NextResponse.json({ id: transfer.id }, { status: 201 });
  });
}

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ workspaceId: string }> }
) {
  const { workspaceId } = await params;
  return withWorkspaceApi(workspaceId, "godowns", async ({ workspace, db }) => {
    const body = await req.json();
    const schema = z.object({
      id: z.string().uuid(),
      status: z.enum(["PENDING", "IN_TRANSIT", "RECEIVED", "CANCELLED"]),
    });
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid status." }, { status: 400 });
    }
    await db.stockTransfer.updateMany({
      where: { id: parsed.data.id, businessId: workspace.id },
      data: { status: parsed.data.status },
    });
    return NextResponse.json({ ok: true });
  });
}
