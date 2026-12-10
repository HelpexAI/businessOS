import { NextResponse } from "next/server";
import { z } from "zod";
import { withWorkspaceApi } from "@/lib/api/workspaceRoute";
import { postPosSale } from "@/lib/ledger/ledgerService";

const posSchema = z.object({
  partyId: z.string().uuid().optional().nullable(),
  holdSaleId: z.string().uuid().optional().nullable(),
  status: z.enum(["COMPLETED", "HOLD"]).default("COMPLETED"),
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

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ workspaceId: string }> }
) {
  const { workspaceId } = await params;
  return withWorkspaceApi(workspaceId, "pos", async ({ workspace, db }) => {
    const [heldBills, completedSales] = await Promise.all([
      db.sale.findMany({
        where: { businessId: workspace.id, status: "HOLD" },
        include: { items: true, party: { select: { id: true, name: true } } },
        orderBy: { createdAt: "desc" },
      }),
      db.sale.findMany({
        where: { businessId: workspace.id, status: "COMPLETED" },
        include: { items: true, party: { select: { id: true, name: true } } },
        orderBy: { soldAt: "desc" },
        take: 50,
      }),
    ]);

    return NextResponse.json({
      heldBills: heldBills.map((b) => ({
        id: b.id,
        receiptNo: b.receiptNo,
        partyId: b.partyId,
        partyName: b.party?.name ?? "Walk-in Customer",
        discountTotal: Number(b.discountTotal),
        grandTotal: Number(b.grandTotal),
        createdAt: b.createdAt.toISOString(),
        items: b.items.map((item) => ({
          inventoryItemId: item.inventoryItemId,
          itemName: item.itemName,
          unit: item.unit,
          quantity: Number(item.quantity),
          unitPrice: Number(item.unitPrice),
          costPrice: Number(item.costPrice),
        })),
      })),
      completedSales: completedSales.map((s) => {
        const snap = (s.receiptData ?? {}) as {
          paymentMode?: string;
          splitLegs?: Array<{ account: string; amountPkr: number }>;
        };
        return {
          id: s.id,
          receiptNo: s.receiptNo,
          partyId: s.partyId,
          partyName: s.party?.name ?? "Walk-in Customer",
          paymentMethod: s.paymentMethod,
          paymentMode: snap.paymentMode ?? null,
          splitLegs: Array.isArray(snap.splitLegs) ? snap.splitLegs : [],
          subtotal: Number(s.subtotal),
          discountTotal: Number(s.discountTotal),
          grandTotal: Number(s.grandTotal),
          paidAmount: Number(s.paidAmount),
          changeAmount: Number(s.changeAmount),
          receiptFormat: s.receiptFormat === "A4" ? "A4" : "THERMAL_80MM",
          soldAt: s.soldAt.toISOString(),
          items: s.items.map((item) => ({
            inventoryItemId: item.inventoryItemId,
            itemName: item.itemName,
            unit: item.unit,
            quantity: Number(item.quantity),
            unitPrice: Number(item.unitPrice),
            costPrice: Number(item.costPrice),
          })),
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
  return withWorkspaceApi(workspaceId, "pos", async ({ session, workspace, db }) => {
    const body = await req.json();
    const parsed = posSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid POS payload.", fieldErrors: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const sale = await postPosSale(db, {
      businessId: workspace.id,
      ...parsed.data,
      cashierName: session.fullName,
    });

    return NextResponse.json(
      {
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
      },
      { status: 201 }
    );
  });
}
