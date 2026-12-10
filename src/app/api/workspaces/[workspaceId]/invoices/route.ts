import { NextResponse } from "next/server";
import { z } from "zod";
import { withWorkspaceApi } from "@/lib/api/workspaceRoute";
import { buildCsvDocument } from "@/lib/export/csv";
import { postInvoice } from "@/lib/ledger/ledgerService";

const createInvoiceSchema = z.object({
  partyId: z.string().uuid("Select a valid client or party."),
  invoiceType: z
    .enum(["WHOLESALE", "RENT", "INSTALLMENT", "CREDIT", "RETAIL", "SALE"])
    .default("CREDIT"),
  dueDate: z.string().optional().nullable(),
  discountPkr: z.coerce.number().min(0).default(0),
  paidNowPkr: z.coerce.number().min(0).default(0),
  account: z.enum(["CASH", "RAAST_BANK", "EASYPAISA_JAZZCASH"]).default("CASH"),
  notes: z.string().trim().optional(),
  items: z
    .array(
      z.object({
        inventoryItemId: z.string().uuid().optional().nullable(),
        propertyUnitId: z.string().uuid().optional().nullable(),
        description: z.string().trim().min(1, "Line item description is required."),
        quantity: z.coerce.number().positive(),
        unitPrice: z.coerce.number().min(0),
      })
    )
    .min(1, "Add at least one invoice line item."),
});

export async function GET(
  req: Request,
  { params }: { params: Promise<{ workspaceId: string }> }
) {
  const { workspaceId } = await params;
  return withWorkspaceApi(workspaceId, "invoices", async ({ workspace, db }) => {
    const { searchParams } = new URL(req.url);
    const statusFilter = searchParams.get("status")?.trim();
    const q = searchParams.get("q")?.trim() ?? "";
    const format = searchParams.get("format")?.trim() ?? "json";

    const invoices = await db.invoice.findMany({
      where: {
        businessId: workspace.id,
        ...(statusFilter
          ? { status: statusFilter as "DRAFT" | "ISSUED" | "PARTIAL" | "PAID" | "OVERDUE" | "CANCELLED" }
          : {}),
        ...(q
          ? {
              OR: [
                { invoiceNo: { contains: q, mode: "insensitive" } },
                { party: { name: { contains: q, mode: "insensitive" } } },
              ],
            }
          : {}),
      },
      include: {
        party: { select: { id: true, name: true, phone: true } },
        items: true,
      },
      orderBy: { issueDate: "desc" },
    });

    if (format === "csv") {
      const csv = buildCsvDocument(
        [
          "Invoice #",
          "Type",
          "Issue Date",
          "Due Date",
          "Client",
          "Status",
          "Total (PKR)",
          "Paid (PKR)",
          "Balance Due (PKR)",
          "Notes",
        ],
        invoices.map((inv) => [
          inv.invoiceNo,
          inv.invoiceType,
          inv.issueDate.toISOString().slice(0, 10),
          inv.dueDate ? inv.dueDate.toISOString().slice(0, 10) : "",
          inv.party?.name ?? "Walk-in Client",
          inv.status,
          Number(inv.grandTotal).toFixed(2),
          Number(inv.paidAmount).toFixed(2),
          Number(inv.balanceDue).toFixed(2),
          inv.notes ?? "",
        ])
      );

      return new NextResponse(csv, {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="invoices-${workspace.slug}.csv"`,
        },
      });
    }

    return NextResponse.json({
      invoices: invoices.map((inv) => ({
        id: inv.id,
        invoiceNo: inv.invoiceNo,
        invoiceType: inv.invoiceType,
        status: inv.status,
        issueDate: inv.issueDate.toISOString(),
        dueDate: inv.dueDate ? inv.dueDate.toISOString() : null,
        partyId: inv.partyId,
        partyName: inv.party?.name ?? "Walk-in Client",
        partyPhone: inv.party?.phone ?? null,
        subtotal: Number(inv.subtotal),
        discountTotal: Number(inv.discountTotal),
        grandTotal: Number(inv.grandTotal),
        paidAmount: Number(inv.paidAmount),
        balanceDue: Number(inv.balanceDue),
        notes: inv.notes,
        items: inv.items.map((item) => ({
          id: item.id,
          description: item.description,
          quantity: Number(item.quantity),
          unitPrice: Number(item.unitPrice),
          lineTotal: Number(item.lineTotal),
        })),
      })),
    });
  });
}

export async function POST(
  req: Request,
  { params }: { params: Promise<{ workspaceId: string }> }
) {
  const { workspaceId } = await params;
  return withWorkspaceApi(workspaceId, "invoices", async ({ workspace, db }) => {
    const body = await req.json();
    const parsed = createInvoiceSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed.", fieldErrors: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const invoice = await postInvoice(db, {
      businessId: workspace.id,
      partyId: d.partyId,
      invoiceType: d.invoiceType,
      dueDate: d.dueDate ? new Date(d.dueDate) : null,
      discountPkr: d.discountPkr,
      paidNowPkr: d.paidNowPkr,
      account: d.account,
      notes: d.notes,
      items: d.items,
    });

    return NextResponse.json(
      {
        invoice: {
          id: invoice.id,
          invoiceNo: invoice.invoiceNo,
          status: invoice.status,
          grandTotal: Number(invoice.grandTotal),
          paidAmount: Number(invoice.paidAmount),
          balanceDue: Number(invoice.balanceDue),
        },
      },
      { status: 201 }
    );
  });
}
