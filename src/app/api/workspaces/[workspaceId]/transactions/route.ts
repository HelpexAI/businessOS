import { NextResponse } from "next/server";
import { withWorkspaceApi } from "@/lib/api/workspaceRoute";
import { buildCsvDocument } from "@/lib/export/csv";
import type {
  LedgerAccount,
  TransactionDirection,
  TransactionSource,
} from "@/generated/prisma/enums";

export async function GET(
  req: Request,
  { params }: { params: Promise<{ workspaceId: string }> }
) {
  const { workspaceId } = await params;
  return withWorkspaceApi(workspaceId, "transactions", async ({ workspace, db }) => {
    const { searchParams } = new URL(req.url);
    const q = searchParams.get("q")?.trim() ?? "";
    const direction = searchParams.get("direction")?.trim() as TransactionDirection | "";
    const source = searchParams.get("source")?.trim() as TransactionSource | "";
    const account = searchParams.get("account")?.trim() as LedgerAccount | "";
    const from = searchParams.get("from")?.trim() ?? "";
    const to = searchParams.get("to")?.trim() ?? "";
    const format = searchParams.get("format")?.trim() ?? "json";

    const dateFilter: { gte?: Date; lte?: Date } = {};
    if (from) {
      dateFilter.gte = new Date(`${from}T00:00:00.000Z`);
    }
    if (to) {
      dateFilter.lte = new Date(`${to}T23:59:59.999Z`);
    }

    const transactions = await db.transaction.findMany({
      where: {
        businessId: workspace.id,
        ...(direction ? { direction } : {}),
        ...(source ? { source } : {}),
        ...(account ? { account } : {}),
        ...(from || to ? { occurredAt: dateFilter } : {}),
        ...(q
          ? {
              OR: [
                { txnCode: { contains: q, mode: "insensitive" } },
                { partyName: { contains: q, mode: "insensitive" } },
                { referenceNo: { contains: q, mode: "insensitive" } },
                { description: { contains: q, mode: "insensitive" } },
              ],
            }
          : {}),
      },
      include: { party: { select: { name: true } } },
      orderBy: { occurredAt: "desc" },
      take: 500,
    });

    if (format === "csv") {
      const header = ["Txn ID", "Date & Time", "Source", "Party", "Reference", "Account", "Direction", "Amount (PKR)"];
      const rows = transactions.map((tx) => [
        tx.txnCode,
        tx.occurredAt.toISOString(),
        tx.source,
        tx.party?.name ?? tx.partyName ?? "",
        tx.referenceNo ?? "",
        tx.account,
        tx.direction,
        Number(tx.amount).toFixed(2),
      ]);
      const csv = buildCsvDocument(header, rows);

      return new NextResponse(csv, {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="transactions-${workspace.slug}.csv"`,
        },
      });
    }

    let moneyIn = 0;
    let moneyOut = 0;
    const mapped = transactions.map((tx) => {
      const amt = Number(tx.amount);
      if (tx.direction === "IN") moneyIn += amt;
      else moneyOut += amt;

      return {
        id: tx.id,
        txnCode: tx.txnCode,
        occurredAt: tx.occurredAt.toISOString(),
        source: tx.source,
        partyName: tx.party?.name ?? tx.partyName ?? "Counter",
        referenceNo: tx.referenceNo,
        description: tx.description,
        account: tx.account,
        direction: tx.direction,
        amount: amt,
      };
    });

    return NextResponse.json({
      summary: {
        moneyIn,
        moneyOut,
        netCashFlow: moneyIn - moneyOut,
      },
      transactions: mapped,
    });
  });
}
