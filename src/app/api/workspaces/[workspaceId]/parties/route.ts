import { NextResponse } from "next/server";
import { z } from "zod";
import { withWorkspaceApi } from "@/lib/api/workspaceRoute";

const createPartySchema = z.object({
  name: z.string().trim().min(1, "Party name is required."),
  partyType: z.enum(["CUSTOMER", "VENDOR", "TENANT", "BUYER", "SELLER", "BOTH"]).default("CUSTOMER"),
  phone: z.string().trim().optional().or(z.literal("")),
  city: z.string().trim().optional().or(z.literal("")),
  creditLimit: z.coerce.number().min(0).default(0),
});

export async function GET(
  req: Request,
  { params }: { params: Promise<{ workspaceId: string }> }
) {
  const { workspaceId } = await params;
  return withWorkspaceApi(workspaceId, undefined, async ({ workspace, db }) => {
    const { searchParams } = new URL(req.url);
    const type = searchParams.get("partyType")?.trim();

    const parties = await db.party.findMany({
      where: {
        businessId: workspace.id,
        isActive: true,
        ...(type ? { partyType: type as "CUSTOMER" | "VENDOR" | "TENANT" | "BUYER" | "SELLER" | "BOTH" } : {}),
      },
      orderBy: { name: "asc" },
    });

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
    });
  });
}

export async function POST(
  req: Request,
  { params }: { params: Promise<{ workspaceId: string }> }
) {
  const { workspaceId } = await params;
  return withWorkspaceApi(workspaceId, undefined, async ({ workspace, db }) => {
    const body = await req.json();
    const parsed = createPartySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed.", fieldErrors: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const party = await db.party.create({
      data: {
        businessId: workspace.id,
        name: d.name,
        partyType: d.partyType,
        phone: d.phone || null,
        city: d.city || null,
        creditLimit: d.creditLimit,
        balanceDir:
          d.partyType === "VENDOR" || d.partyType === "SELLER"
            ? "PAYABLE"
            : "RECEIVABLE",
      },
    });

    return NextResponse.json(
      {
        party: {
          id: party.id,
          name: party.name,
          partyType: party.partyType,
          phone: party.phone,
          city: party.city,
          currentBalance: Number(party.currentBalance),
          balanceDir: party.balanceDir,
        },
      },
      { status: 201 }
    );
  });
}
