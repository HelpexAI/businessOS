import { NextResponse } from "next/server";
import { z } from "zod";
import { withAdminApi } from "@/lib/api/adminRoute";
import { hashPassword } from "@/lib/auth/password";
import { generateUniqueSlug } from "@/lib/auth/workspaces";
import { getMonthlyPricePkr, TRIAL_DAYS } from "@/lib/navigation/workspaceTabs";

const provisionSchema = z.object({
  businessName: z.string().trim().min(2),
  businessType: z.enum(["KIRYANA", "MEDICAL", "ELECTRONICS", "WHOLESALE", "REAL_ESTATE"]),
  ownerEmail: z.string().trim().toLowerCase().email(),
  ownerName: z.string().trim().min(2).optional().default("Business Owner"),
  city: z.string().trim().optional(),
  phone: z.string().trim().optional(),
  subscriptionStatus: z.enum(["TRIAL", "ACTIVE"]).default("TRIAL"),
});

export async function GET() {
  return withAdminApi(async ({ db }) => {
    const workspaces = await db.businessWorkspace.findMany({
      include: {
        owner: { select: { email: true, fullName: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({
      workspaces: workspaces.map((w) => ({
        id: w.id,
        name: w.name,
        slug: w.slug,
        businessType: w.businessType,
        ownerEmail: w.owner.email,
        ownerName: w.owner.fullName,
        city: w.city,
        subscriptionStatus: w.subscriptionStatus,
        monthlyPricePkr: w.monthlyPricePkr,
        trialEndsAt: w.trialEndsAt.toISOString(),
        createdAt: w.createdAt.toISOString(),
      })),
    });
  });
}

export async function POST(req: Request) {
  return withAdminApi(async ({ db }) => {
    const body = await req.json();
    const parsed = provisionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed.", fieldErrors: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const defaultPasswordHash = await hashPassword("Welcome123!");
    const monthlyPricePkr = getMonthlyPricePkr(d.businessType);
    const trialEndsAt = new Date(Date.now() + TRIAL_DAYS * 24 * 60 * 60 * 1000);

    const created = await db.$transaction(async (tx) => {
      let owner = await tx.user.findUnique({ where: { email: d.ownerEmail } });
      if (!owner) {
        owner = await tx.user.create({
          data: {
            email: d.ownerEmail,
            fullName: d.ownerName,
            phone: d.phone || null,
            passwordHash: defaultPasswordHash,
            isActive: true,
          },
        });
      }

      const typeConfig = await tx.businessTypeTabConfig.findUnique({
        where: { businessType: d.businessType },
      });

      const slug = await generateUniqueSlug(tx, d.businessName);
      const ws = await tx.businessWorkspace.create({
        data: {
          ownerId: owner.id,
          name: d.businessName,
          slug,
          businessType: d.businessType,
          city: d.city || null,
          phone: d.phone || null,
          monthlyPricePkr,
          trialEndsAt,
          subscriptionStatus: d.subscriptionStatus,
          disabledTabs: typeConfig?.disabledTabs ?? [],
        },
        include: {
          owner: { select: { email: true, fullName: true } },
        },
      });

      await tx.businessStaff.create({
        data: {
          businessId: ws.id,
          userId: owner.id,
          role: "OWNER",
          permissions: ["*"],
          isActive: true,
        },
      });

      return ws;
    });

    return NextResponse.json(
      {
        workspace: {
          id: created.id,
          name: created.name,
          slug: created.slug,
          businessType: created.businessType,
          ownerEmail: created.owner.email,
          ownerName: created.owner.fullName,
          city: created.city,
          subscriptionStatus: created.subscriptionStatus,
          monthlyPricePkr: created.monthlyPricePkr,
          trialEndsAt: created.trialEndsAt.toISOString(),
          createdAt: created.createdAt.toISOString(),
        },
      },
      { status: 201 }
    );
  });
}
