import { NextResponse } from "next/server";
import { z } from "zod";
import { withWorkspaceApi } from "@/lib/api/workspaceRoute";

const auditSchema = z.object({
  auditTitle: z.string().trim().min(2, "Audit title is required."),
  counts: z
    .array(
      z.object({
        inventoryItemId: z.string().uuid(),
        physicalQty: z.coerce.number().min(0),
      })
    )
    .min(1, "Count at least one item."),
});

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ workspaceId: string }> }
) {
  const { workspaceId } = await params;
  return withWorkspaceApi(workspaceId, "audit", async ({ workspace, db }) => {
    const audits = await db.stockAudit.findMany({
      where: { businessId: workspace.id },
      orderBy: { auditedAt: "desc" },
      take: 30,
    });

    return NextResponse.json({
      audits: audits.map((a) => ({
        id: a.id,
        auditTitle: a.auditTitle,
        status: a.status,
        totalItemsChecked: a.totalItemsChecked,
        discrepancyCount: a.discrepancyCount,
        varianceValuePkr: Number(a.varianceValuePkr),
        auditedAt: a.auditedAt.toISOString(),
      })),
    });
  });
}

export async function POST(
  req: Request,
  { params }: { params: Promise<{ workspaceId: string }> }
) {
  const { workspaceId } = await params;
  return withWorkspaceApi(workspaceId, "audit", async ({ workspace, db }) => {
    const body = await req.json();
    const parsed = auditSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed.", fieldErrors: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const items = await db.inventoryItem.findMany({
      where: {
        businessId: workspace.id,
        id: { in: parsed.data.counts.map((c) => c.inventoryItemId) },
      },
    });
    const itemMap = new Map(items.map((i) => [i.id, i]));

    let discrepancyCount = 0;
    let varianceValuePkr = 0;
    const snapshot: Array<{
      itemId: string;
      name: string;
      systemQty: number;
      physicalQty: number;
      varianceQty: number;
      variancePkr: number;
    }> = [];

    for (const c of parsed.data.counts) {
      const inv = itemMap.get(c.inventoryItemId);
      if (!inv) continue;
      const systemQty = Number(inv.stockQty);
      const varianceQty = c.physicalQty - systemQty;
      const variancePkr = varianceQty * Number(inv.costPrice);
      if (Math.abs(varianceQty) > 0.0001) {
        discrepancyCount += 1;
      }
      varianceValuePkr += variancePkr;
      snapshot.push({
        itemId: inv.id,
        name: inv.name,
        systemQty,
        physicalQty: c.physicalQty,
        varianceQty,
        variancePkr,
      });
    }

    const audit = await db.stockAudit.create({
      data: {
        businessId: workspace.id,
        auditTitle: parsed.data.auditTitle,
        status: discrepancyCount > 0 ? "DISCREPANCY_REVIEW" : "COMPLETED",
        totalItemsChecked: snapshot.length,
        discrepancyCount,
        varianceValuePkr,
        snapshot,
      },
    });

    return NextResponse.json(
      {
        audit: {
          id: audit.id,
          auditTitle: audit.auditTitle,
          status: audit.status,
          totalItemsChecked: audit.totalItemsChecked,
          discrepancyCount: audit.discrepancyCount,
          varianceValuePkr: Number(audit.varianceValuePkr),
          auditedAt: audit.auditedAt.toISOString(),
        },
      },
      { status: 201 }
    );
  });
}
