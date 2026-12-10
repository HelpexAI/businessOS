import { NextResponse } from "next/server";
import { z } from "zod";
import { withWorkspaceApi } from "@/lib/api/workspaceRoute";
import { postKhataOperation } from "@/lib/ledger/ledgerService";

const khataActionSchema = z.object({
  partyId: z.string().uuid("Select a valid party."),
  action: z.enum(["ADD_RECEIVABLE", "ADD_PAYABLE", "COLLECT_PAYMENT", "PAY_VENDOR"]),
  amountPkr: z.coerce.number().positive("Amount must be greater than 0."),
  account: z.enum(["CASH", "RAAST_BANK", "EASYPAISA_JAZZCASH"]).default("CASH"),
  description: z.string().trim().optional(),
});

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ workspaceId: string }> }
) {
  const { workspaceId } = await params;
  return withWorkspaceApi(workspaceId, "khata", async ({ workspace, db }) => {
    const [parties, entries] = await Promise.all([
      db.party.findMany({
        where: { businessId: workspace.id, isActive: true },
        orderBy: [{ currentBalance: "desc" }, { name: "asc" }],
      }),
      db.khataEntry.findMany({
        where: { businessId: workspace.id },
        include: { party: { select: { name: true, partyType: true } } },
        orderBy: { entryDate: "desc" },
        take: 60,
      }),
    ]);

    return NextResponse.json({
      parties: parties.map((p) => ({
        id: p.id,
        name: p.name,
        partyType: p.partyType,
        phone: p.phone,
        city: p.city,
        currentBalance: Number(p.currentBalance),
        balanceDir: p.balanceDir,
      })),
      entries: entries.map((e) => ({
        id: e.id,
        partyId: e.partyId,
        partyName: e.party.name,
        direction: e.direction,
        entryType: e.entryType,
        amount: Number(e.amount),
        balanceAfter: Number(e.balanceAfter),
        referenceNo: e.referenceNo,
        description: e.description,
        entryDate: e.entryDate.toISOString(),
      })),
    });
  });
}

export async function POST(
  req: Request,
  { params }: { params: Promise<{ workspaceId: string }> }
) {
  const { workspaceId } = await params;
  return withWorkspaceApi(workspaceId, "khata", async ({ workspace, db }) => {
    const body = await req.json();
    const parsed = khataActionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed.", fieldErrors: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const result = await postKhataOperation(db, {
      businessId: workspace.id,
      ...parsed.data,
    });

    return NextResponse.json(
      {
        partyBalance: Number(result.party.currentBalance),
        balanceDir: result.party.balanceDir,
        entryId: result.entry.id,
      },
      { status: 201 }
    );
  });
}
