import { NextResponse } from "next/server";
import { z } from "zod";
import { withWorkspaceApi } from "@/lib/api/workspaceRoute";

const updatePartySchema = z.object({
  name: z.string().trim().min(1, "Party name is required."),
  partyType: z.enum(["CUSTOMER", "VENDOR", "TENANT", "BUYER", "SELLER", "BOTH"]).optional(),
  phone: z.string().trim().optional().nullable(),
  city: z.string().trim().optional().nullable(),
});

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ workspaceId: string; partyId: string }> }
) {
  const { workspaceId, partyId } = await params;
  return withWorkspaceApi(workspaceId, undefined, async ({ workspace, db }) => {
    const body = await req.json();
    const parsed = updatePartySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed.", fieldErrors: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const existing = await db.party.findFirst({
      where: { id: partyId, businessId: workspace.id },
    });
    if (!existing) {
      return NextResponse.json({ error: "Party not found." }, { status: 404 });
    }

    const d = parsed.data;
    const updated = await db.party.update({
      where: { id: existing.id },
      data: {
        name: d.name,
        ...(d.partyType
          ? {
              partyType: d.partyType,
              balanceDir:
                d.partyType === "VENDOR" || d.partyType === "SELLER"
                  ? "PAYABLE"
                  : "RECEIVABLE",
            }
          : {}),
        ...(d.phone !== undefined ? { phone: d.phone || null } : {}),
        ...(d.city !== undefined ? { city: d.city || null } : {}),
      },
    });

    return NextResponse.json({
      party: {
        id: updated.id,
        name: updated.name,
        partyType: updated.partyType,
        phone: updated.phone,
        city: updated.city,
        currentBalance: Number(updated.currentBalance),
        balanceDir: updated.balanceDir,
      },
    });
  });
}
