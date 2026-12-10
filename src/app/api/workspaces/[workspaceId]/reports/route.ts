import { NextResponse } from "next/server";
import { withWorkspaceApi } from "@/lib/api/workspaceRoute";
import { buildCsvDocument } from "@/lib/export/csv";

function resolveRange(rangeKey: string): { start: Date; end: Date } {
  const now = new Date();
  const y = now.getUTCFullYear();
  const m = now.getUTCMonth();

  if (rangeKey === "last_month") {
    const start = new Date(Date.UTC(y, m - 1, 1));
    const end = new Date(Date.UTC(y, m, 0));
    return { start, end };
  }
  if (rangeKey === "this_quarter") {
    const qStartMonth = Math.floor(m / 3) * 3;
    const start = new Date(Date.UTC(y, qStartMonth, 1));
    const end = new Date(Date.UTC(y, m + 1, 0));
    return { start, end };
  }
  const start = new Date(Date.UTC(y, m, 1));
  const end = new Date(Date.UTC(y, m + 1, 0));
  return { start, end };
}

export async function GET(
  req: Request,
  { params }: { params: Promise<{ workspaceId: string }> }
) {
  const { workspaceId } = await params;
  return withWorkspaceApi(workspaceId, "reports", async ({ workspace, db }) => {
    const { searchParams } = new URL(req.url);
    const range = searchParams.get("range") ?? "this_month";
    const format = searchParams.get("format") ?? "json";
    const { start, end } = resolveRange(range);

    const metrics = await db.dailyBusinessMetric.findMany({
      where: {
        businessId: workspace.id,
        metricDate: { gte: start, lte: end },
      },
      orderBy: { metricDate: "asc" },
    });

    const monthlyMap = new Map<
      string,
      {
        month: string;
        sales: number;
        cogs: number;
        purchases: number;
        expenses: number;
        udhaarRecovered: number;
        netProfit: number;
      }
    >();

    let grossSales = 0;
    let cogs = 0;
    let expenses = 0;

    for (const row of metrics) {
      const mKey = row.metricDate.toISOString().slice(0, 7);
      const s = Number(row.grossSales);
      const c = Number(row.cogsTotal);
      const p = Number(row.purchasesTotal);
      const e = Number(row.expensesTotal);
      const u = Number(row.khataCollected);
      const profit = s - c - e;

      grossSales += s;
      cogs += c;
      expenses += e;

      const cur = monthlyMap.get(mKey) ?? {
        month: mKey,
        sales: 0,
        cogs: 0,
        purchases: 0,
        expenses: 0,
        udhaarRecovered: 0,
        netProfit: 0,
      };
      cur.sales += s;
      cur.cogs += c;
      cur.purchases += p;
      cur.expenses += e;
      cur.udhaarRecovered += u;
      cur.netProfit += profit;
      monthlyMap.set(mKey, cur);
    }

    const monthlyRows = Array.from(monthlyMap.values());

    if (format === "csv") {
      const header = [
        "Month",
        "Sales (PKR)",
        "Purchases (PKR)",
        "Expenses (PKR)",
        "Udhaar Recovered (PKR)",
        "Net Profit (PKR)",
      ];
      const csv = buildCsvDocument(
        header,
        monthlyRows.map((r) => [
          r.month,
          r.sales.toFixed(2),
          r.purchases.toFixed(2),
          r.expenses.toFixed(2),
          r.udhaarRecovered.toFixed(2),
          r.netProfit.toFixed(2),
        ])
      );
      return new NextResponse(csv, {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="pnl-report-${workspace.slug}-${range}.csv"`,
        },
      });
    }

    return NextResponse.json({
      range,
      kpis: {
        grossSales,
        cogs,
        expenses,
        netProfit: grossSales - cogs - expenses,
      },
      monthlyRows,
    });
  });
}
