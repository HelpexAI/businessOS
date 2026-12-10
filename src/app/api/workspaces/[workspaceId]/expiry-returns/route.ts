import { NextResponse } from "next/server";
import { z } from "zod";
import { withWorkspaceApi } from "@/lib/api/workspaceRoute";
import type { ExpiryReturnStatus } from "@/generated/prisma/enums";

const expiryReturnSchema = z.object({
  medicineBatchId: z.string().uuid("Select a medicine batch."),
  distributorName: z.string().trim().min(1, "Distributor name is required."),
  quantity: z.coerce.number().positive("Quantity must be greater than zero."),
  claimAmount: z.coerce.number().min(0),
  status: z
    .enum(["PENDING", "SUBMITTED_TO_DISTRIBUTOR", "CREDITED", "REJECTED"])
    .default("SUBMITTED_TO_DISTRIBUTOR"),
  notes: z.string().trim().optional(),
});

function shouldDeductStock(status: ExpiryReturnStatus): boolean {
  return status === "SUBMITTED_TO_DISTRIBUTOR" || status === "CREDITED";
}

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ workspaceId: string }> }
) {
  const { workspaceId } = await params;
  return withWorkspaceApi(workspaceId, "expiry-returns", async ({ workspace, db }) => {
    const [returns, batches, items] = await Promise.all([
      db.expiryReturn.findMany({
        where: { businessId: workspace.id },
        orderBy: { returnedAt: "desc" },
      }),
      db.medicineBatch.findMany({
        where: { businessId: workspace.id },
        select: { id: true, batchNumber: true, inventoryItemId: true, quantityOnHand: true },
        orderBy: { expiryDate: "asc" },
      }),
      db.inventoryItem.findMany({
        where: { businessId: workspace.id },
        select: { id: true, name: true },
      }),
    ]);

    const itemMap = new Map(items.map((i) => [i.id, i.name]));
    const batchMap = new Map(
      batches.map((b) => [
        b.id,
        { batchNumber: b.batchNumber, itemName: itemMap.get(b.inventoryItemId) ?? "Medicine" },
      ])
    );

    return NextResponse.json({
      batches: batches.map((b) => ({
        id: b.id,
        batchNumber: b.batchNumber,
        medicineName: itemMap.get(b.inventoryItemId) ?? "Medicine",
        quantityOnHand: Number(b.quantityOnHand),
      })),
      returns: returns.map((r) => {
        const meta = batchMap.get(r.medicineBatchId);
        return {
          id: r.id,
          medicineBatchId: r.medicineBatchId,
          batchNumber: meta?.batchNumber ?? "—",
          medicineName: meta?.itemName ?? "Medicine",
          distributorName: r.distributorName,
          quantity: Number(r.quantity),
          claimAmount: Number(r.claimAmount),
          status: r.status,
          stockDeducted: r.stockDeducted,
          returnedAt: r.returnedAt.toISOString(),
          notes: r.notes,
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
  return withWorkspaceApi(workspaceId, "expiry-returns", async ({ workspace, db }) => {
    const body = await req.json();
    const parsed = expiryReturnSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed.", fieldErrors: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const result = await db.$transaction(async (tx) => {
      const batch = await tx.medicineBatch.findFirst({
        where: { id: d.medicineBatchId, businessId: workspace.id },
      });
      if (!batch) {
        throw new Error("Medicine batch not found in this workspace.");
      }

      const deductNow = shouldDeductStock(d.status);
      if (deductNow) {
        const availBatch = Number(batch.quantityOnHand);
        const deductQty = Math.min(availBatch, d.quantity);
        if (deductQty > 0) {
          await tx.medicineBatch.update({
            where: { id: batch.id },
            data: { quantityOnHand: Math.max(0, availBatch - deductQty) },
          });
          const inv = await tx.inventoryItem.findFirst({
            where: { id: batch.inventoryItemId, businessId: workspace.id },
          });
          if (inv) {
            await tx.inventoryItem.update({
              where: { id: inv.id },
              data: { stockQty: Math.max(0, Number(inv.stockQty) - deductQty) },
            });
          }
        }
      }

      return tx.expiryReturn.create({
        data: {
          businessId: workspace.id,
          medicineBatchId: batch.id,
          distributorName: d.distributorName,
          quantity: d.quantity,
          claimAmount: d.claimAmount,
          status: d.status,
          stockDeducted: deductNow,
          notes: d.notes || null,
        },
      });
    });

    return NextResponse.json({ id: result.id }, { status: 201 });
  });
}

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ workspaceId: string }> }
) {
  const { workspaceId } = await params;
  return withWorkspaceApi(workspaceId, "expiry-returns", async ({ workspace, db }) => {
    const body = await req.json();
    const schema = z.object({
      id: z.string().uuid(),
      status: z.enum(["PENDING", "SUBMITTED_TO_DISTRIBUTOR", "CREDITED", "REJECTED"]),
    });
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid status update." }, { status: 400 });
    }

    await db.$transaction(async (tx) => {
      const existing = await tx.expiryReturn.findFirst({
        where: { id: parsed.data.id, businessId: workspace.id },
      });
      if (!existing) {
        throw new Error("Return record not found.");
      }

      const batch = await tx.medicineBatch.findFirst({
        where: { id: existing.medicineBatchId, businessId: workspace.id },
      });

      const targetShouldDeduct = shouldDeductStock(parsed.data.status);
      const returnQty = Number(existing.quantity);

      if (batch) {
        const inv = await tx.inventoryItem.findFirst({
          where: { id: batch.inventoryItemId, businessId: workspace.id },
        });

        // Transition: not yet deducted -> returned/completed => subtract from Batch + Inventory
        if (!existing.stockDeducted && targetShouldDeduct) {
          const deductQty = Math.min(Number(batch.quantityOnHand), returnQty);
          await tx.medicineBatch.update({
            where: { id: batch.id },
            data: { quantityOnHand: Math.max(0, Number(batch.quantityOnHand) - deductQty) },
          });
          if (inv) {
            await tx.inventoryItem.update({
              where: { id: inv.id },
              data: { stockQty: Math.max(0, Number(inv.stockQty) - deductQty) },
            });
          }
        }
        // Transition: already deducted -> rejected or pending => restore to Batch + Inventory
        else if (existing.stockDeducted && !targetShouldDeduct) {
          await tx.medicineBatch.update({
            where: { id: batch.id },
            data: { quantityOnHand: { increment: returnQty } },
          });
          if (inv) {
            await tx.inventoryItem.update({
              where: { id: inv.id },
              data: { stockQty: { increment: returnQty } },
            });
          }
        }
      }

      await tx.expiryReturn.update({
        where: { id: existing.id },
        data: {
          status: parsed.data.status,
          stockDeducted: targetShouldDeduct,
        },
      });
    });

    return NextResponse.json({ ok: true });
  });
}

export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ workspaceId: string }> }
) {
  const { workspaceId } = await params;
  return withWorkspaceApi(workspaceId, "expiry-returns", async ({ workspace, db }) => {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id") ?? "";
    if (!id) {
      return NextResponse.json({ error: "Return id is required." }, { status: 400 });
    }

    await db.$transaction(async (tx) => {
      const existing = await tx.expiryReturn.findFirst({
        where: { id, businessId: workspace.id },
      });
      if (!existing) {
        throw new Error("Return record not found.");
      }

      // Restore stock back to Batch + Inventory if this return had subtracted stock
      if (existing.stockDeducted) {
        const returnQty = Number(existing.quantity);
        const batch = await tx.medicineBatch.findFirst({
          where: { id: existing.medicineBatchId, businessId: workspace.id },
        });
        if (batch) {
          await tx.medicineBatch.update({
            where: { id: batch.id },
            data: { quantityOnHand: { increment: returnQty } },
          });
          const inv = await tx.inventoryItem.findFirst({
            where: { id: batch.inventoryItemId, businessId: workspace.id },
          });
          if (inv) {
            await tx.inventoryItem.update({
              where: { id: inv.id },
              data: { stockQty: { increment: returnQty } },
            });
          }
        }
      }

      await tx.expiryReturn.delete({
        where: { id: existing.id },
      });
    });

    return NextResponse.json({ ok: true });
  });
}
