import { NextResponse } from "next/server";
import { z } from "zod";
import { withWorkspaceApi } from "@/lib/api/workspaceRoute";

const updateSettingsSchema = z.object({
  action: z.enum(["UPDATE_DETAILS", "RENEW_PLAN"]).default("UPDATE_DETAILS"),
  name: z.string().trim().min(2).optional(),
  phone: z.string().trim().optional(),
  city: z.string().trim().optional(),
  address: z.string().trim().optional(),
  receiptFooter: z.string().trim().optional(),
});

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ workspaceId: string }> }
) {
  const { workspaceId } = await params;
  return withWorkspaceApi(workspaceId, "settings", async ({ workspace, db }) => {
    const body = await req.json();
    const parsed = updateSettingsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid settings payload." }, { status: 400 });
    }

    const d = parsed.data;
    if (d.action === "RENEW_PLAN") {
      const updated = await db.businessWorkspace.update({
        where: { id: workspace.id },
        data: {
          subscriptionStatus: "ACTIVE",
          trialEndsAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        },
      });
      return NextResponse.json({
        subscriptionStatus: updated.subscriptionStatus,
        trialEndsAt: updated.trialEndsAt.toISOString(),
      });
    }

    const updated = await db.businessWorkspace.update({
      where: { id: workspace.id },
      data: {
        ...(d.name ? { name: d.name } : {}),
        phone: d.phone ?? null,
        city: d.city ?? null,
        address: d.address ?? null,
        receiptFooter: d.receiptFooter ?? null,
      },
    });

    return NextResponse.json({
      workspace: {
        name: updated.name,
        phone: updated.phone,
        city: updated.city,
        address: updated.address,
        receiptFooter: updated.receiptFooter,
      },
    });
  });
}
