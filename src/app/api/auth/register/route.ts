import { NextResponse } from "next/server";
import { z } from "zod";
import { Prisma } from "@/generated/prisma/client";
import { verifyOtpVerificationToken } from "@/lib/auth/otp";
import { hashPassword } from "@/lib/auth/password";
import { setSessionCookie } from "@/lib/auth/session";
import { generateUniqueSlug, getUserWorkspaces } from "@/lib/auth/workspaces";
import { getDbClient } from "@/lib/db/getDbClient";
import { getMonthlyPricePkr, TRIAL_DAYS } from "@/lib/navigation/workspaceTabs";
import { isBusinessTypeSuspended } from "@/lib/platform/businessTypeControls";

const registerSchema = z.object({
  fullName: z.string().trim().min(2, "Full name must be at least 2 characters."),
  email: z.string().trim().toLowerCase().email("Enter a valid email address."),
  password: z.string().min(6, "Password must be at least 6 characters."),
  verificationToken: z.string().min(1, "Email OTP verification is required."),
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

    const {
      fullName,
      email,
      password,
      verificationToken,
      businessName,
      businessType,
      phone,
      city,
    } = parsed.data;

    const emailVerified = await verifyOtpVerificationToken(
      verificationToken,
      email,
      "SIGNUP"
    );
    if (!emailVerified) {
      return NextResponse.json(
        {
          error:
            "Email verification expired or invalid. Please verify your 6-digit code again.",
        },
        { status: 403 }
      );
    }

    if (await isBusinessTypeSuspended(businessType)) {
      return NextResponse.json(
        { error: "This business type is currently suspended and cannot be registered." },
        { status: 403 }
      );
    }

    const db = getDbClient();
    const normalizedPhone = phone || null;

    // Run independent read checks and password hashing in parallel BEFORE starting the transaction
    // to minimize remote DB transaction duration.
    const [existingUser, phoneInUse, typeConfig, slug, passwordHash] =
      await Promise.all([
        db.user.findUnique({
          where: { email },
          select: { id: true },
        }),
        normalizedPhone
          ? db.user.findUnique({
              where: { phone: normalizedPhone },
              select: { id: true },
            })
          : Promise.resolve(null),
        db.businessTypeTabConfig.findUnique({
          where: { businessType },
          select: { disabledTabs: true },
        }),
        generateUniqueSlug(db, businessName),
        hashPassword(password),
      ]);

    if (existingUser) {
      return NextResponse.json(
        {
          error:
            "An account with this email already exists. Please sign in to add another business.",
        },
        { status: 409 }
      );
    }

    const monthlyPricePkr = getMonthlyPricePkr(businessType);
    const trialEndsAt = new Date(Date.now() + TRIAL_DAYS * 24 * 60 * 60 * 1000);

    const result = await db.$transaction(
      async (tx) => {
        const user = await tx.user.create({
          data: {
            email,
            fullName,
            phone: phoneInUse ? null : normalizedPhone,
            passwordHash,
            emailVerifiedAt: new Date(),
          },
          select: {
            id: true,
            email: true,
            fullName: true,
            isSuperAdmin: true,
          },
        });

        const workspace = await tx.businessWorkspace.create({
          data: {
            ownerId: user.id,
            name: businessName,
            slug,
            businessType,
            phone: normalizedPhone,
            city: city || null,
            monthlyPricePkr,
            trialEndsAt,
            subscriptionStatus: "TRIAL",
            disabledTabs: typeConfig?.disabledTabs ?? [],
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
      },
      { maxWait: 10000, timeout: 20000 }
    );

    await setSessionCookie(
      {
        sub: result.user.id,
        email: result.user.email,
        username: null,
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
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return NextResponse.json(
        { error: "An account or workspace with these details already exists." },
        { status: 409 }
      );
    }
    console.error("POST /api/auth/register error:", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error && error.message
            ? `Unable to create workspace: ${error.message}`
            : "Unable to create workspace. Please try again.",
      },
      { status: 500 }
    );
  }
}
