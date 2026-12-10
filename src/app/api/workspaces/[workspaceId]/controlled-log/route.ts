import { NextResponse } from "next/server";
import { z } from "zod";
import { withWorkspaceApi } from "@/lib/api/workspaceRoute";

const controlledSchema = z.object({
  medicineBatchId: z.string().uuid().optional().or(z.literal("")),
  medicineName: z.string().trim().min(1, "Medicine name is required."),
  patientName: z.string().trim().min(1, "Patient name is required."),
  patientCnic: z.string().trim().min(5, "Patient CNIC is required."),
  prescriberName: z.string().trim().min(1, "Doctor / prescriber name is required."),
  prescriptionRef: z.string().trim().optional().or(z.literal("")),
  quantityDispensed: z.coerce.number().positive(),
});

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ workspaceId: string }> }
) {
  const { workspaceId } = await params;
  return withWorkspaceApi(workspaceId, "controlled-log", async ({ workspace, db }) => {
    const logs = await db.controlledDispensingLog.findMany({
      where: { businessId: workspace.id },
      orderBy: { dispensedAt: "desc" },
      take: 100,
    });

    return NextResponse.json({
      logs: logs.map((l) => ({
        id: l.id,
        medicineBatchId: l.medicineBatchId,
        medicineName: l.medicineName,
        patientName: l.patientName,
        patientCnic: l.patientCnic,
        prescriberName: l.prescriberName,
        prescriptionRef: l.prescriptionRef,
        quantityDispensed: Number(l.quantityDispensed),
        dispensedAt: l.dispensedAt.toISOString(),
      })),
    });
  });
}

export async function POST(
  req: Request,
  { params }: { params: Promise<{ workspaceId: string }> }
) {
  const { workspaceId } = await params;
  return withWorkspaceApi(workspaceId, "controlled-log", async ({ workspace, db }) => {
    const body = await req.json();
    const parsed = controlledSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed.", fieldErrors: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const created = await db.controlledDispensingLog.create({
      data: {
        businessId: workspace.id,
        medicineBatchId: d.medicineBatchId || null,
        medicineName: d.medicineName,
        patientName: d.patientName,
        patientCnic: d.patientCnic,
        prescriberName: d.prescriberName,
        prescriptionRef: d.prescriptionRef || null,
        quantityDispensed: d.quantityDispensed,
      },
    });

    return NextResponse.json(
      {
        log: {
          id: created.id,
          medicineBatchId: created.medicineBatchId,
          medicineName: created.medicineName,
          patientName: created.patientName,
          patientCnic: created.patientCnic,
          prescriberName: created.prescriberName,
          prescriptionRef: created.prescriptionRef,
          quantityDispensed: Number(created.quantityDispensed),
          dispensedAt: created.dispensedAt.toISOString(),
        },
      },
      { status: 201 }
    );
  });
}
