import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth/session";
import { generateUniqueSlug, getUserWorkspaces } from "@/lib/auth/workspaces";
import { getDbClient } from "@/lib/db/getDbClient";
import { getMonthlyPricePkr, TRIAL_DAYS } from "@/lib/navigation/workspaceTabs";
import { isBusinessTypeSuspended } from "@/lib/platform/businessTypeControls";

const createWorkspaceSchema = z.object({
  businessName: z.string().trim().min(2, "Business name must be at least 2 characters."),
  businessType: z.enum(["KIRYANA", "MEDICAL", "ELECTRONICS", "WHOLESALE", "REAL_ESTATE"]),
  phone: z.string().trim().min(7, "Enter a valid phone number.").optional().or(z.literal("")),
  city: z.string().trim().min(2, "City is required.").optional().or(z.literal("")),
  startTrial: z.boolean().optional().default(true),
});

export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }
  const workspaces = await getUserWorkspaces(session.sub);
  return NextResponse.json({ workspaces });
}

export async function POST(req: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json(
      { error: "Authentication required. Please sign in first." },
      { status: 401 }
    );
  }

  try {
    const body = await req.json();
    const parsed = createWorkspaceSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Validation failed.",
          fieldErrors: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const { businessName, businessType, phone, city } = parsed.data;
    if (await isBusinessTypeSuspended(businessType)) {
      return NextResponse.json(
        { error: "This business type is currently suspended and unavailable." },
        { status: 403 }
      );
    }

    const db = getDbClient();
    const monthlyPricePkr = getMonthlyPricePkr(businessType);
    const trialEndsAt = new Date(Date.now() + TRIAL_DAYS * 24 * 60 * 60 * 1000);

    const [slug, typeConfig] = await Promise.all([
      generateUniqueSlug(db, businessName),
      db.businessTypeTabConfig.findUnique({
        where: { businessType },
        select: { disabledTabs: true },
      }),
    ]);

    const workspace = await db.$transaction(
      async (tx) => {
        const created = await tx.businessWorkspace.create({
          data: {
            ownerId: session.sub,
            name: businessName,
            slug,
            businessType,
            phone: phone || null,
            city: city || null,
            monthlyPricePkr,
            trialEndsAt,
            subscriptionStatus: "TRIAL",
            disabledTabs: typeConfig?.disabledTabs ?? [],
          },
        });

        await tx.businessStaff.create({
          data: {
            businessId: created.id,
            userId: session.sub,
            role: "OWNER",
            permissions: ["*"],
            isActive: true,
          },
        });

        return created;
      },
      { maxWait: 10000, timeout: 20000 }
    );

    const workspaces = await getUserWorkspaces(session.sub);

    return NextResponse.json(
      {
        workspace: {
          id: workspace.id,
          name: workspace.name,
          slug: workspace.slug,
          businessType: workspace.businessType,
          monthlyPricePkr: workspace.monthlyPricePkr,
          trialEndsAt: workspace.trialEndsAt.toISOString(),
          subscriptionStatus: workspace.subscriptionStatus,
        },
        workspaces,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/workspaces error:", error);
    return NextResponse.json(
      { error: "Unable to create business workspace." },
      { status: 500 }
    );
  }
}
