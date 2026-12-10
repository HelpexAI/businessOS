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
