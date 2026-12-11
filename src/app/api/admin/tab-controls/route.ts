import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { withAdminApi } from "@/lib/api/adminRoute";

const updateControlsSchema = z
  .object({
    businessType: z.enum(["KIRYANA", "MEDICAL", "ELECTRONICS", "WHOLESALE", "REAL_ESTATE"]),
    disabledTabs: z.array(z.string().trim().min(1)).optional(),
    isSuspended: z.boolean().optional(),
  })
  .refine(
    (data) => data.disabledTabs !== undefined || data.isSuspended !== undefined,
    { message: "Provide disabledTabs or isSuspended to update." }
  );

export async function GET() {
  return withAdminApi(async ({ db }) => {
    const configs = await db.businessTypeTabConfig.findMany();
    return NextResponse.json({ configs });
  });
}

export async function POST(req: Request) {
  return withAdminApi(async ({ db }) => {
    const body = await req.json();
    const parsed = updateControlsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid control payload." }, { status: 400 });
    }

    const { businessType, disabledTabs, isSuspended } = parsed.data;
    const sanitized =
      disabledTabs !== undefined
        ? Array.from(
            new Set(disabledTabs.filter((t) => t !== "dashboard" && t !== "settings"))
          )
        : undefined;

    const result = await db.$transaction(async (tx) => {
      const config = await tx.businessTypeTabConfig.upsert({
        where: { businessType },
        update: {
          ...(sanitized !== undefined ? { disabledTabs: sanitized } : {}),
          ...(isSuspended !== undefined ? { isSuspended } : {}),
        },
        create: {
          businessType,
          disabledTabs: sanitized ?? [],
          isSuspended: isSuspended ?? false,
        },
      });

      let workspacesUpdated = 0;
      if (sanitized !== undefined) {
        const res = await tx.businessWorkspace.updateMany({
          where: { businessType },
          data: { disabledTabs: sanitized },
        });
        workspacesUpdated = res.count;
      } else {
        workspacesUpdated = await tx.businessWorkspace.count({
          where: { businessType },
        });
      }

      return { config, workspacesUpdated };
    });

    revalidatePath("/", "layout");

    return NextResponse.json({
      ok: true,
      businessType,
      disabledTabs: result.config.disabledTabs,
      isSuspended: result.config.isSuspended,
      workspacesUpdated: result.workspacesUpdated,
    });
  });
}
