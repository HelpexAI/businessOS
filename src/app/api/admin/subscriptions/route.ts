import { NextResponse } from "next/server";
import { z } from "zod";
import { withAdminApi } from "@/lib/api/adminRoute";
import { TRIAL_DAYS } from "@/lib/navigation/workspaceTabs";

const recordPaymentSchema = z.object({
  businessId: z.string().uuid(),
  action: z.enum(["RECORD_PAYMENT", "START_60_DAY_TRIAL", "MARK_PAST_DUE"]).default("RECORD_PAYMENT"),
  amountPkr: z.coerce.number().min(0).default(0),
  paymentMethod: z.enum(["CASH", "RAAST_BANK", "EASYPAISA_JAZZCASH"]).default("RAAST_BANK"),
  monthsAdded: z.coerce.number().int().min(1).max(24).default(1),
  referenceNo: z.string().trim().optional(),
  notes: z.string().trim().optional(),
});

export async function GET() {
  return withAdminApi(async ({ db }) => {
    const [workspaces, payments] = await Promise.all([
      db.businessWorkspace.findMany({
        include: { owner: { select: { email: true, fullName: true } } },
        orderBy: { trialEndsAt: "asc" },
      }),
      db.subscriptionPayment.findMany({
        orderBy: { paidAt: "desc" },
        take: 50,
      }),
    ]);

    const wsMap = new Map(workspaces.map((w) => [w.id, w.name]));

    return NextResponse.json({
      workspaces: workspaces.map((w) => ({
        id: w.id,
        name: w.name,
        businessType: w.businessType,
        ownerEmail: w.owner.email,
        monthlyPricePkr: w.monthlyPricePkr,
        subscriptionStatus: w.subscriptionStatus,
        trialEndsAt: w.trialEndsAt.toISOString(),
      })),
      payments: payments.map((p) => ({
        id: p.id,
        businessId: p.businessId,
        workspaceName: wsMap.get(p.businessId) ?? "Workspace",
        amountPkr: Number(p.amountPkr),
        paymentMethod: p.paymentMethod,
        referenceNo: p.referenceNo,
        monthsAdded: p.monthsAdded,
        recordedBy: p.recordedBy,
        paidAt: p.paidAt.toISOString(),
      })),
    });
  });
}

export async function POST(req: Request) {
  return withAdminApi(async ({ session, db }) => {
    const body = await req.json();
    const parsed = recordPaymentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed.", fieldErrors: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const updated = await db.$transaction(async (tx) => {
      const ws = await tx.businessWorkspace.findUnique({
        where: { id: d.businessId },
      });
      if (!ws) {
        throw new Error("Workspace not found.");
      }

      if (d.action === "START_60_DAY_TRIAL") {
        const trialEndsAt = new Date(Date.now() + TRIAL_DAYS * 24 * 60 * 60 * 1000);
        return tx.businessWorkspace.update({
          where: { id: ws.id },
          data: {
            subscriptionStatus: "TRIAL",
            trialEndsAt,
          },
        });
      }

      if (d.action === "MARK_PAST_DUE") {
        return tx.businessWorkspace.update({
          where: { id: ws.id },
          data: { subscriptionStatus: "PAST_DUE" },
        });
      }

      const baseDate =
        ws.trialEndsAt.getTime() > Date.now() ? ws.trialEndsAt.getTime() : Date.now();
      const nextExpiry = new Date(
        baseDate + d.monthsAdded * 30 * 24 * 60 * 60 * 1000
      );

      await tx.subscriptionPayment.create({
        data: {
          businessId: ws.id,
          amountPkr: d.amountPkr > 0 ? d.amountPkr : ws.monthlyPricePkr * d.monthsAdded,
          paymentMethod: d.paymentMethod,
          referenceNo: d.referenceNo || null,
          monthsAdded: d.monthsAdded,
          recordedBy: session.email,
          notes: d.notes || null,
        },
      });

      return tx.businessWorkspace.update({
        where: { id: ws.id },
        data: {
          subscriptionStatus: "ACTIVE",
          trialEndsAt: nextExpiry,
        },
      });
    });

    return NextResponse.json({
      workspace: {
        id: updated.id,
        subscriptionStatus: updated.subscriptionStatus,
        trialEndsAt: updated.trialEndsAt.toISOString(),
      },
    });
  });
}
