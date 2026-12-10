import { NextResponse } from "next/server";
import { z } from "zod";
import { hashPassword } from "@/lib/auth/password";
import { withWorkspaceApi } from "@/lib/api/workspaceRoute";

const createStaffSchema = z.object({
  fullName: z.string().trim().min(2),
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(6).optional().default("Staff123!"),
  role: z.enum(["MANAGER", "CASHIER", "STOREKEEPER", "RECOVERY_AGENT"]),
  permissions: z.array(z.string()).default([]),
});

const updateStaffSchema = z.object({
  staffId: z.string().uuid(),
  role: z.enum(["OWNER", "MANAGER", "CASHIER", "STOREKEEPER", "RECOVERY_AGENT"]),
  permissions: z.array(z.string()),
  isActive: z.boolean().default(true),
});

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ workspaceId: string }> }
) {
  const { workspaceId } = await params;
  return withWorkspaceApi(workspaceId, "staff", async ({ workspace, db }) => {
    const members = await db.businessStaff.findMany({
      where: { businessId: workspace.id },
      include: {
        user: { select: { id: true, fullName: true, email: true, phone: true } },
      },
      orderBy: { createdAt: "asc" },
    });

    return NextResponse.json({
      staff: members.map((m) => ({
        id: m.id,
        userId: m.userId,
        fullName: m.user.fullName,
        email: m.user.email,
        phone: m.user.phone,
        role: m.role,
        permissions: m.permissions,
        isActive: m.isActive,
      })),
    });
  });
}

export async function POST(
  req: Request,
  { params }: { params: Promise<{ workspaceId: string }> }
) {
  const { workspaceId } = await params;
  return withWorkspaceApi(workspaceId, "staff", async ({ workspace, db }) => {
    const body = await req.json();
    const parsed = createStaffSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed.", fieldErrors: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const passwordHash = await hashPassword(d.password);

    const member = await db.$transaction(async (tx) => {
      let user = await tx.user.findUnique({ where: { email: d.email } });
      if (!user) {
        user = await tx.user.create({
          data: {
            email: d.email,
            fullName: d.fullName,
            passwordHash,
            isActive: true,
          },
        });
      }

      return tx.businessStaff.upsert({
        where: {
          businessId_userId: {
            businessId: workspace.id,
            userId: user.id,
          },
        },
        update: {
          role: d.role,
          permissions: d.permissions,
          isActive: true,
        },
        create: {
          businessId: workspace.id,
          userId: user.id,
          role: d.role,
          permissions: d.permissions,
          isActive: true,
        },
        include: {
          user: { select: { id: true, fullName: true, email: true, phone: true } },
        },
      });
    });

    return NextResponse.json(
      {
        staff: {
          id: member.id,
          userId: member.userId,
          fullName: member.user.fullName,
          email: member.user.email,
          phone: member.user.phone,
          role: member.role,
          permissions: member.permissions,
          isActive: member.isActive,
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
  return withWorkspaceApi(workspaceId, "staff", async ({ workspace, db }) => {
    const body = await req.json();
    const parsed = updateStaffSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid permission payload." }, { status: 400 });
    }

    const existing = await db.businessStaff.findFirst({
      where: { id: parsed.data.staffId, businessId: workspace.id },
    });
    if (!existing) {
      return NextResponse.json({ error: "Staff member not found." }, { status: 404 });
    }

    await db.businessStaff.update({
      where: { id: existing.id },
      data: {
        role: parsed.data.role,
        permissions: parsed.data.permissions,
        isActive: parsed.data.isActive,
      },
    });

    return NextResponse.json({ ok: true });
  });
}
