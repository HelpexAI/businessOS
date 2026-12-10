import { NextResponse } from "next/server";
import { z } from "zod";
import { withWorkspaceApi } from "@/lib/api/workspaceRoute";
import { generateDocCode } from "@/lib/ledger/ledgerService";

const createRepairSchema = z.object({
  customerName: z.string().trim().min(1),
  customerPhone: z.string().trim().optional(),
  deviceName: z.string().trim().min(1),
  imeiOrSerial: z.string().trim().optional(),
  faultSummary: z.string().trim().min(1),
  isWarranty: z.boolean().default(false),
  estimatedCost: z.coerce.number().min(0).default(0),
});

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ workspaceId: string }> }
) {
  const { workspaceId } = await params;
  return withWorkspaceApi(workspaceId, "repairs", async ({ workspace, db }) => {
    const tickets = await db.repairTicket.findMany({
      where: { businessId: workspace.id },
      orderBy: { receivedAt: "desc" },
    });

    return NextResponse.json({
      tickets: tickets.map((t) => ({
        id: t.id,
        ticketNo: t.ticketNo,
        customerName: t.customerName,
        customerPhone: t.customerPhone,
        deviceName: t.deviceName,
        imeiOrSerial: t.imeiOrSerial,
        faultSummary: t.faultSummary,
        isWarranty: t.isWarranty,
        estimatedCost: Number(t.estimatedCost),
        finalCost: Number(t.finalCost),
        status: t.status,
        receivedAt: t.receivedAt.toISOString(),
      })),
    });
  });
}

export async function POST(
  req: Request,
  { params }: { params: Promise<{ workspaceId: string }> }
) {
  const { workspaceId } = await params;
  return withWorkspaceApi(workspaceId, "repairs", async ({ workspace, db }) => {
    const body = await req.json();
    const parsed = createRepairSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Validation failed." }, { status: 400 });
    }

    const d = parsed.data;
    const ticket = await db.repairTicket.create({
      data: {
        businessId: workspace.id,
        ticketNo: generateDocCode("REP"),
        customerName: d.customerName,
        customerPhone: d.customerPhone || null,
        deviceName: d.deviceName,
        imeiOrSerial: d.imeiOrSerial || null,
        faultSummary: d.faultSummary,
        isWarranty: d.isWarranty,
        estimatedCost: d.isWarranty ? 0 : d.estimatedCost,
        status: "RECEIVED",
      },
    });
    return NextResponse.json({ id: ticket.id }, { status: 201 });
  });
}

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ workspaceId: string }> }
) {
  const { workspaceId } = await params;
  return withWorkspaceApi(workspaceId, "repairs", async ({ workspace, db }) => {
    const body = await req.json();
    const schema = z.object({
      id: z.string().uuid(),
      status: z.enum([
        "RECEIVED",
        "DIAGNOSING",
        "AWAITING_PARTS",
        "REPAIRED",
        "DELIVERED",
        "CANCELLED",
      ]),
    });
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid status." }, { status: 400 });
    }
    await db.repairTicket.updateMany({
      where: { id: parsed.data.id, businessId: workspace.id },
      data: {
        status: parsed.data.status,
        completedAt:
          parsed.data.status === "DELIVERED" || parsed.data.status === "REPAIRED"
            ? new Date()
            : undefined,
      },
    });
    return NextResponse.json({ ok: true });
  });
}
