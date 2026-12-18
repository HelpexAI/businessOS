import { NextResponse } from "next/server";
import { z } from "zod";
import { withAdminApi } from "@/lib/api/adminRoute";

export async function GET() {
  return withAdminApi(async ({ db }) => {
    const users = await db.user.findMany({
      include: {
        ownedWorkspaces: { select: { id: true, name: true, businessType: true } },
        staffMemberships: {
          where: { isActive: true },
          select: { businessId: true },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({
      users: users.map((u) => {
        const workspaceIds = new Set([
          ...u.ownedWorkspaces.map((w) => w.id),
          ...u.staffMemberships.map((s) => s.businessId),
        ]);
        return {
          id: u.id,
          fullName: u.fullName,
          email: u.email,
          phone: u.phone,
          isSuperAdmin: u.isSuperAdmin,
          isActive: u.isActive,
          workspaceCount: workspaceIds.size,
          workspaceNames: u.ownedWorkspaces.map((w) => w.name),
          createdAt: u.createdAt.toISOString(),
        };
      }),
    });
  });
}

export async function PATCH(req: Request) {
  return withAdminApi(async ({ session, db }) => {
    const body = await req.json();
    const schema = z.object({
      userId: z.string().uuid(),
      isActive: z.boolean(),
    });
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid user update." }, { status: 400 });
    }
    if (parsed.data.userId === session.sub) {
      return NextResponse.json(
        { error: "You cannot deactivate your own admin account." },
        { status: 400 }
      );
    }

    await db.user.update({
      where: { id: parsed.data.userId },
      data: { isActive: parsed.data.isActive },
    });

    return NextResponse.json({ ok: true });
  });
}

export async function DELETE(req: Request) {
  return withAdminApi(async ({ session, db }) => {
    const body = await req.json();
    const schema = z.object({
      userId: z.string().uuid(),
    });
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid user identifier." }, { status: 400 });
    }

    const { userId } = parsed.data;
    if (userId === session.sub) {
      return NextResponse.json(
        { error: "You cannot delete your own active admin account." },
        { status: 400 }
      );
    }

    const target = await db.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        isSuperAdmin: true,
        ownedWorkspaces: {
          select: { id: true },
        },
      },
    });

    if (!target) {
      return NextResponse.json({ error: "User account not found." }, { status: 404 });
    }

    if (target.isSuperAdmin) {
      return NextResponse.json(
        { error: "Platform administrator accounts cannot be deleted here." },
        { status: 403 }
      );
    }

    const ownedIds = target.ownedWorkspaces.map((w) => w.id);

    await db.$transaction(
      async (tx) => {
        if (ownedIds.length > 0) {
          await tx.subscriptionPayment.deleteMany({
            where: { businessId: { in: ownedIds } },
          });
          // Deleting owned BusinessWorkspace rows cascades across all workspace-scoped tables
          await tx.businessWorkspace.deleteMany({
            where: { id: { in: ownedIds } },
          });
        }

        await tx.businessStaff.deleteMany({
          where: { userId: target.id },
        });

        await tx.emailOtp.deleteMany({
          where: { email: target.email },
        });

        await tx.user.delete({
          where: { id: target.id },
        });
      },
      { maxWait: 10000, timeout: 30000 }
    );

    return NextResponse.json({
      ok: true,
      deletedUserId: target.id,
      deletedWorkspacesCount: ownedIds.length,
    });
  });
}
