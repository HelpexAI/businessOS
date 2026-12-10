import { NextResponse } from "next/server";
import { z } from "zod";
import { withWorkspaceApi } from "@/lib/api/workspaceRoute";
import {
  appendLedgerTransaction,
  applySignedPartyBalance,
  upsertDailyMetric,
} from "@/lib/ledger/ledgerService";

const createBatchSchema = z.object({
  inventoryItemId: z.string().uuid().optional().or(z.literal("")),
  medicineName: z.string().trim().min(1, "Medicine name is required."),
  partyId: z.string().uuid().optional().or(z.literal("")),
  batchNumber: z.string().trim().min(1, "Batch number is required."),
  formulaName: z.string().trim().optional().or(z.literal("")),
  manufacturer: z.string().trim().optional().or(z.literal("")),
  expiryDate: z.string().min(4, "Expiry date is required."),
  receivedAt: z.string().optional().or(z.literal("")),
  quantityOnHand: z.coerce.number().min(0),
  purchaseRate: z.coerce.number().min(0),
  mrpRate: z.coerce.number().min(0),
  paidNowPkr: z.coerce.number().min(0).default(0),
  account: z.enum(["CASH", "RAAST_BANK", "EASYPAISA_JAZZCASH"]).default("CASH"),
  isNarcotic: z.boolean().default(false),
});

const updateBatchSchema = z.object({
  id: z.string().uuid(),
  partyId: z.string().uuid().optional().nullable().or(z.literal("")),
  batchNumber: z.string().trim().min(1).optional(),
  formulaName: z.string().trim().optional().nullable(),
  manufacturer: z.string().trim().optional().nullable(),
  expiryDate: z.string().min(4).optional(),
  receivedAt: z.string().optional(),
  quantityOnHand: z.coerce.number().min(0).optional(),
  purchaseRate: z.coerce.number().min(0).optional(),
  mrpRate: z.coerce.number().min(0).optional(),
  isNarcotic: z.boolean().optional(),
});

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ workspaceId: string }> }
) {
  const { workspaceId } = await params;
  return withWorkspaceApi(workspaceId, "batches", async ({ workspace, db }) => {
    const [batches, items] = await Promise.all([
      db.medicineBatch.findMany({
        where: { businessId: workspace.id },
        orderBy: { expiryDate: "asc" },
      }),
      db.inventoryItem.findMany({
        where: { businessId: workspace.id, isActive: true },
        select: { id: true, name: true },
      }),
    ]);

    const itemMap = new Map(items.map((i) => [i.id, i.name]));

    return NextResponse.json({
      batches: batches.map((b) => ({
        id: b.id,
        inventoryItemId: b.inventoryItemId,
        medicineName: itemMap.get(b.inventoryItemId) ?? "Medicine",
        partyId: b.partyId,
        vendorName: b.vendorName,
        batchNumber: b.batchNumber,
        formulaName: b.formulaName,
        manufacturer: b.manufacturer,
        expiryDate: b.expiryDate.toISOString(),
        receivedAt: b.receivedAt.toISOString(),
        quantityOnHand: Number(b.quantityOnHand),
        purchaseRate: Number(b.purchaseRate),
        mrpRate: Number(b.mrpRate),
        paidAmount: Number(b.paidAmount),
        isNarcotic: b.isNarcotic,
      })),
    });
  });
}

export async function POST(
  req: Request,
  { params }: { params: Promise<{ workspaceId: string }> }
) {
  const { workspaceId } = await params;
  return withWorkspaceApi(workspaceId, "batches", async ({ workspace, db }) => {
    const body = await req.json();
    const parsed = createBatchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed.", fieldErrors: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const result = await db.$transaction(async (tx) => {
      let vendorName: string | null = null;
      if (d.partyId) {
        const vendor = await tx.party.findFirst({
          where: { id: d.partyId, businessId: workspace.id },
          select: { id: true, name: true },
        });
        if (!vendor) {
          throw new Error("Selected vendor not found in this workspace.");
        }
        vendorName = vendor.name;
      }

      let inv = d.inventoryItemId
        ? await tx.inventoryItem.findFirst({
            where: { id: d.inventoryItemId, businessId: workspace.id },
          })
        : await tx.inventoryItem.findFirst({
            where: {
              businessId: workspace.id,
              isActive: true,
              name: { equals: d.medicineName, mode: "insensitive" },
            },
          });

      if (d.inventoryItemId && !inv) {
        throw new Error("Referenced medicine item not found.");
      }

      if (inv) {
        inv = await tx.inventoryItem.update({
          where: { id: inv.id },
          data: {
            stockQty: { increment: d.quantityOnHand },
            costPrice: d.purchaseRate,
            salePrice: d.mrpRate,
          },
        });
      } else {
        inv = await tx.inventoryItem.create({
          data: {
            businessId: workspace.id,
            name: d.medicineName,
            category: d.formulaName || "Medicine",
            unit: "PACK",
            costPrice: d.purchaseRate,
            salePrice: d.mrpRate,
            stockQty: d.quantityOnHand,
            reorderLevel: 5,
            isActive: true,
          },
        });
      }

      const receivedAt = d.receivedAt ? new Date(d.receivedAt) : new Date();
      const totalBatchCost = d.quantityOnHand * d.purchaseRate;
      const paidAmount = Math.max(0, Math.min(d.paidNowPkr, totalBatchCost));
      const unpaidPayable = Math.max(0, totalBatchCost - paidAmount);

      const batch = await tx.medicineBatch.create({
        data: {
          businessId: workspace.id,
          inventoryItemId: inv.id,
          partyId: d.partyId || null,
          vendorName,
          batchNumber: d.batchNumber,
          formulaName: d.formulaName || null,
          manufacturer: d.manufacturer || null,
          expiryDate: new Date(d.expiryDate),
          receivedAt,
          quantityOnHand: d.quantityOnHand,
          purchaseRate: d.purchaseRate,
          mrpRate: d.mrpRate,
          paidAmount,
          isNarcotic: d.isNarcotic,
        },
      });

      if (paidAmount > 0) {
        await appendLedgerTransaction(tx, {
          businessId: workspace.id,
          partyId: d.partyId || null,
          partyName: vendorName ?? inv.name,
          direction: "OUT",
          source: "PURCHASE",
          account: d.account,
          amountPkr: paidAmount,
          referenceCode: d.batchNumber,
          referenceId: batch.id,
          description: `Batch Purchase: ${inv.name} (${d.batchNumber})`,
          occurredAt: receivedAt,
        });
      }

      if (unpaidPayable > 0 && d.partyId) {
        await applySignedPartyBalance(tx, {
          businessId: workspace.id,
          partyId: d.partyId,
          signedDelta: -unpaidPayable,
          entryDirection: "PAYABLE",
          entryType: "CREDIT",
          amountPkr: unpaidPayable,
          referenceNo: d.batchNumber,
          description: `Batch Credit: ${inv.name} (${d.batchNumber})`,
          entryDate: receivedAt,
        });
      }

      if (totalBatchCost > 0 || paidAmount > 0) {
        await upsertDailyMetric(tx, workspace.id, receivedAt, {
          purchasesPkr: totalBatchCost,
          moneyOutPkr: paidAmount,
        });
      }

      return { batch, medicineName: inv.name };
    });

    return NextResponse.json(
      {
        batch: {
          id: result.batch.id,
          inventoryItemId: result.batch.inventoryItemId,
          medicineName: result.medicineName,
          partyId: result.batch.partyId,
          vendorName: result.batch.vendorName,
          batchNumber: result.batch.batchNumber,
          formulaName: result.batch.formulaName,
          manufacturer: result.batch.manufacturer,
          expiryDate: result.batch.expiryDate.toISOString(),
          receivedAt: result.batch.receivedAt.toISOString(),
          quantityOnHand: Number(result.batch.quantityOnHand),
          purchaseRate: Number(result.batch.purchaseRate),
          mrpRate: Number(result.batch.mrpRate),
          paidAmount: Number(result.batch.paidAmount),
          isNarcotic: result.batch.isNarcotic,
        },
      },
      { status: 201 }
    );
  });
}

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ workspaceId: string }> }
) {
  const { workspaceId } = await params;
  return withWorkspaceApi(workspaceId, "batches", async ({ workspace, db }) => {
    const body = await req.json();
    const parsed = updateBatchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed.", fieldErrors: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const result = await db.$transaction(async (tx) => {
      const existing = await tx.medicineBatch.findFirst({
        where: { id: d.id, businessId: workspace.id },
      });
      if (!existing) {
        throw new Error("Batch not found in this workspace.");
      }

      let nextPartyId = existing.partyId;
      let nextVendorName = existing.vendorName;
      if (d.partyId !== undefined) {
        if (d.partyId) {
          const vendor = await tx.party.findFirst({
            where: { id: d.partyId, businessId: workspace.id },
            select: { id: true, name: true },
          });
          if (!vendor) throw new Error("Selected vendor not found.");
          nextPartyId = vendor.id;
          nextVendorName = vendor.name;
        } else {
          nextPartyId = null;
          nextVendorName = null;
        }
      }

      const qtyDelta =
        d.quantityOnHand !== undefined
          ? d.quantityOnHand - Number(existing.quantityOnHand)
          : 0;

      const updatedBatch = await tx.medicineBatch.update({
        where: { id: existing.id },
        data: {
          partyId: nextPartyId,
          vendorName: nextVendorName,
          ...(d.batchNumber !== undefined ? { batchNumber: d.batchNumber } : {}),
          ...(d.formulaName !== undefined ? { formulaName: d.formulaName || null } : {}),
          ...(d.manufacturer !== undefined ? { manufacturer: d.manufacturer || null } : {}),
          ...(d.expiryDate !== undefined ? { expiryDate: new Date(d.expiryDate) } : {}),
          ...(d.receivedAt ? { receivedAt: new Date(d.receivedAt) } : {}),
          ...(d.quantityOnHand !== undefined ? { quantityOnHand: d.quantityOnHand } : {}),
          ...(d.purchaseRate !== undefined ? { purchaseRate: d.purchaseRate } : {}),
          ...(d.mrpRate !== undefined ? { mrpRate: d.mrpRate } : {}),
          ...(d.isNarcotic !== undefined ? { isNarcotic: d.isNarcotic } : {}),
        },
      });

      const inv = await tx.inventoryItem.findFirst({
        where: { id: existing.inventoryItemId, businessId: workspace.id },
      });

      if (inv) {
        const nextStock = Math.max(0, Number(inv.stockQty) + qtyDelta);
        await tx.inventoryItem.update({
          where: { id: inv.id },
          data: {
            stockQty: nextStock,
            ...(d.purchaseRate !== undefined ? { costPrice: d.purchaseRate } : {}),
            ...(d.mrpRate !== undefined ? { salePrice: d.mrpRate } : {}),
          },
        });
      }

      return { batch: updatedBatch, medicineName: inv?.name ?? "Medicine" };
    });

    return NextResponse.json({
      batch: {
        id: result.batch.id,
        inventoryItemId: result.batch.inventoryItemId,
        medicineName: result.medicineName,
        partyId: result.batch.partyId,
        vendorName: result.batch.vendorName,
        batchNumber: result.batch.batchNumber,
        formulaName: result.batch.formulaName,
        manufacturer: result.batch.manufacturer,
        expiryDate: result.batch.expiryDate.toISOString(),
        receivedAt: result.batch.receivedAt.toISOString(),
        quantityOnHand: Number(result.batch.quantityOnHand),
        purchaseRate: Number(result.batch.purchaseRate),
        mrpRate: Number(result.batch.mrpRate),
        paidAmount: Number(result.batch.paidAmount),
        isNarcotic: result.batch.isNarcotic,
      },
    });
  });
}

export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ workspaceId: string }> }
) {
  const { workspaceId } = await params;
  return withWorkspaceApi(workspaceId, "batches", async ({ workspace, db }) => {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id") ?? "";
    if (!id) {
      return NextResponse.json({ error: "Batch id is required." }, { status: 400 });
    }

    await db.$transaction(async (tx) => {
      const existing = await tx.medicineBatch.findFirst({
        where: { id, businessId: workspace.id },
      });
      if (!existing) {
        throw new Error("Batch not found in this workspace.");
      }

      const batchQty = Number(existing.quantityOnHand);
      if (batchQty > 0) {
        const inv = await tx.inventoryItem.findFirst({
          where: { id: existing.inventoryItemId, businessId: workspace.id },
        });
        if (inv) {
          await tx.inventoryItem.update({
            where: { id: inv.id },
            data: { stockQty: Math.max(0, Number(inv.stockQty) - batchQty) },
          });
        }
      }

      // Clean up any linked expiry returns for this batch inside the same workspace
      await tx.expiryReturn.deleteMany({
        where: { businessId: workspace.id, medicineBatchId: existing.id },
      });

      await tx.medicineBatch.delete({
        where: { id: existing.id },
      });
    });

    return NextResponse.json({ ok: true });
  });
}
