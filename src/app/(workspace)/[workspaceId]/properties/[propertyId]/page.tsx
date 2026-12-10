import { Suspense } from "react";
import { notFound } from "next/navigation";
import { RealEstatePropertyDetailClient } from "@/components/workspace/verticals/RealEstatePropertyDetailClient";
import { requireWorkspaceAccess } from "@/lib/guards/workspaceGuard";

async function PropertyDetailLoader({
  params,
}: {
  params: Promise<{ workspaceId: string; propertyId: string }>;
}) {
  const { workspaceId, propertyId } = await params;
  const { workspace, db } = await requireWorkspaceAccess(
    workspaceId,
    "properties"
  );

  const [unit, parties, rentBills, installments, commissions] =
    await Promise.all([
      db.propertyUnit.findFirst({
        where: { id: propertyId, businessId: workspace.id },
      }),
      db.party.findMany({
        where: { businessId: workspace.id, isActive: true },
        select: { id: true, name: true, phone: true, partyType: true },
        orderBy: { name: "asc" },
      }),
      db.rentMeterBill.findMany({
        where: { businessId: workspace.id, propertyUnitId: propertyId },
        orderBy: { billingMonth: "desc" },
      }),
      db.propertyInstallment.findMany({
        where: { businessId: workspace.id, propertyUnitId: propertyId },
        orderBy: { createdAt: "desc" },
      }),
      db.agentCommission.findMany({
        where: { businessId: workspace.id, propertyUnitId: propertyId },
        orderBy: { dealDate: "desc" },
      }),
    ]);

  if (!unit) {
    notFound();
  }

  const partyById = new Map(parties.map((p) => [p.id, p]));
  const assignedParty = unit.tenantPartyId
    ? partyById.get(unit.tenantPartyId) ?? null
    : null;
  const sellerParty = unit.sellerPartyId
    ? partyById.get(unit.sellerPartyId) ?? null
    : null;

  const rentDue = rentBills
    .filter((b) => b.status === "UNPAID" || b.status === "PARTIAL")
    .reduce(
      (sum, b) => sum + Math.max(0, Number(b.totalAmount) - Number(b.paidAmount)),
      0
    );
  const instDue = installments
    .filter((i) => i.status === "ACTIVE")
    .reduce(
      (sum, i) => sum + Math.max(0, Number(i.totalPrice) - Number(i.paidAmount)),
      0
    );

  return (
    <RealEstatePropertyDetailClient
      workspaceId={workspace.id}
      parties={parties.map((p) => ({
        id: p.id,
        name: p.name,
        partyType: p.partyType,
      }))}
      initialDetail={{
        unit: {
          id: unit.id,
          projectName: unit.projectName,
          unitCode: unit.unitCode,
          unitType: unit.unitType,
          areaSize: unit.areaSize,
          monthlyRent: unit.monthlyRent ? Number(unit.monthlyRent) : null,
          salePrice: unit.salePrice ? Number(unit.salePrice) : null,
          securityDeposit: unit.securityDeposit ? Number(unit.securityDeposit) : null,
          tenantPartyId: unit.tenantPartyId,
          tenantName: assignedParty?.name ?? null,
          tenantPhone: assignedParty?.phone ?? null,
          sellerPartyId: unit.sellerPartyId,
          sellerName: sellerParty?.name ?? null,
          sellerPhone: sellerParty?.phone ?? null,
          occupancyStatus: unit.occupancyStatus,
          dueBalance: rentDue + instDue,
          createdAt: unit.createdAt.toISOString(),
          updatedAt: unit.updatedAt.toISOString(),
        },
        rentBills: rentBills.map((b) => ({
          id: b.id,
          billingMonth: b.billingMonth,
          rentAmount: Number(b.rentAmount),
          electricityAmount: Number(b.electricityAmount),
          gasAmount: Number(b.gasAmount),
          waterMaintenance: Number(b.waterMaintenance),
          totalAmount: Number(b.totalAmount),
          paidAmount: Number(b.paidAmount),
          status: b.status,
        })),
        installments: installments.map((i) => ({
          id: i.id,
          scheduleNo: i.scheduleNo,
          buyerName: partyById.get(i.partyId)?.name ?? "Buyer",
          totalPrice: Number(i.totalPrice),
          paidAmount: Number(i.paidAmount),
          installmentAmount: Number(i.installmentAmount),
          frequency: i.frequency,
          status: i.status,
        })),
        commissions: commissions.map((c) => ({
          id: c.id,
          agentName: c.agentName,
          dealValue: Number(c.dealValue),
          commissionRate: Number(c.commissionRate),
          commissionAmount: Number(c.commissionAmount),
          paidAmount: Number(c.paidAmount),
          status: c.status,
          dealDate: c.dealDate.toISOString(),
        })),
      }}
    />
  );
}

export default function PropertyDetailPage({
  params,
}: {
  params: Promise<{ workspaceId: string; propertyId: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="rounded-[12px] border border-[var(--border-default)] bg-[var(--bg-card)] p-6 text-xs text-[var(--text-muted)]">
          Loading property details...
        </div>
      }
    >
      <PropertyDetailLoader params={params} />
    </Suspense>
  );
}
