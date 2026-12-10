import { NextResponse } from "next/server";
import { z } from "zod";
import { withAdminApi } from "@/lib/api/adminRoute";

const updateTabsSchema = z.object({
  businessType: z.enum(["KIRYANA", "MEDICAL", "ELECTRONICS", "WHOLESALE", "REAL_ESTATE"]),
  disabledTabs: z.array(z.string().trim().min(1)),
});

export async function GET() {
  return withAdminApi(async ({ db }) => {
    const configs = await db.businessTypeTabConfig.findMany();
    return NextResponse.json({ configs });
  });
}

export async function POST(req: Request) {
  return withAdminApi(async ({ db }) => {
    const body = await req.json();
    const parsed = updateTabsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid tab override payload." }, { status: 400 });
    }

    const { businessType, disabledTabs } = parsed.data;
    // Never allow disabling core dashboard or settings
    const sanitized = Array.from(
      new Set(disabledTabs.filter((t) => t !== "dashboard" && t !== "settings"))
    );

    const affected = await db.$transaction(async (tx) => {
      await tx.businessTypeTabConfig.upsert({
        where: { businessType },
        update: { disabledTabs: sanitized },
        create: { businessType, disabledTabs: sanitized },
      });

      const res = await tx.businessWorkspace.updateMany({
        where: { businessType },
        data: { disabledTabs: sanitized },
      });

      return res.count;
    });

    return NextResponse.json({
      ok: true,
      businessType,
      disabledTabs: sanitized,
      workspacesUpdated: affected,
    });
  });
}
