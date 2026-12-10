import { NextResponse } from "next/server";
import { z } from "zod";
import { hashPassword } from "@/lib/auth/password";
import { setSessionCookie } from "@/lib/auth/session";
import { generateUniqueSlug, getUserWorkspaces } from "@/lib/auth/workspaces";
import { getDbClient } from "@/lib/db/getDbClient";
import { getMonthlyPricePkr, TRIAL_DAYS } from "@/lib/navigation/workspaceTabs";

const registerSchema = z.object({
  fullName: z.string().trim().min(2, "Full name must be at least 2 characters."),
  email: z.string().trim().toLowerCase().email("Enter a valid email address."),
  password: z.string().min(6, "Password must be at least 6 characters."),
  businessName: z.string().trim().min(2, "Business name must be at least 2 characters."),
  businessType: z.enum(["KIRYANA", "MEDICAL", "ELECTRONICS", "WHOLESALE", "REAL_ESTATE"]),
  phone: z.string().trim().min(7, "Enter a valid phone number.").optional().or(z.literal("")),
  city: z.string().trim().min(2, "City is required.").optional().or(z.literal("")),
  startTrial: z.boolean().optional().default(true),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = registerSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Validation failed.",
          fieldErrors: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const { fullName, email, password, businessName, businessType, phone, city } =
      parsed.data;

    const db = getDbClient();
    const existingUser = await db.user.findUnique({
      where: { email },
      select: { id: true },
    });

    if (existingUser) {
      return NextResponse.json(
        { error: "An account with this email already exists. Please sign in to add another business." },
        { status: 409 }
      );
    }

    const passwordHash = await hashPassword(password);
    const monthlyPricePkr = getMonthlyPricePkr(businessType);
    const trialEndsAt = new Date(Date.now() + TRIAL_DAYS * 24 * 60 * 60 * 1000);

    const result = await db.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          email,
          fullName,
          phone: phone || null,
          passwordHash,
        },
        select: {
          id: true,
          email: true,
          fullName: true,
          isSuperAdmin: true,
        },
      });

      const slug = await generateUniqueSlug(tx, businessName);

      const workspace = await tx.businessWorkspace.create({
        data: {
          ownerId: user.id,
          name: businessName,
          slug,
          businessType,
          phone: phone || null,
          city: city || null,
          monthlyPricePkr,
          trialEndsAt,
          subscriptionStatus: "TRIAL",
          disabledTabs: [],
        },
      });

      await tx.businessStaff.create({
        data: {
          businessId: workspace.id,
          userId: user.id,
          role: "OWNER",
          permissions: ["*"],
          isActive: true,
        },
      });

      return { user, workspace };
    });

    await setSessionCookie(
      {
        sub: result.user.id,
        email: result.user.email,
        fullName: result.user.fullName,
        isSuperAdmin: result.user.isSuperAdmin,
      },
      true
    );

    const workspaces = await getUserWorkspaces(result.user.id);

    return NextResponse.json(
      {
        user: result.user,
        workspace: {
          id: result.workspace.id,
          name: result.workspace.name,
          slug: result.workspace.slug,
          businessType: result.workspace.businessType,
          monthlyPricePkr: result.workspace.monthlyPricePkr,
          trialEndsAt: result.workspace.trialEndsAt.toISOString(),
          subscriptionStatus: result.workspace.subscriptionStatus,
        },
        workspaces,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/auth/register error:", error);
    return NextResponse.json(
      { error: "Unable to register business account. Ensure PostgreSQL is running and migrated." },
      { status: 500 }
    );
  }
}
