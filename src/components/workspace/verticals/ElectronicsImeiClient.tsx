"use client";

import React, { useState } from "react";
import { useSyncedState } from "@/hooks/useSyncedState";
import { useAutoDismissState } from "@/hooks/useAutoDismissState";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Input,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui";

interface SerialDTO {
  id: string;
  imeiOrSerial: string;
  secondaryImei: string | null;
  brandModel: string;
  warrantyMonths: number;
  warrantyEndsAt: string | null;
  status: string;
}

export function ElectronicsImeiClient({
  workspaceId,
  initialSerials,
}: {
  workspaceId: string;
  initialSerials: SerialDTO[];
}) {
  const [serials, setSerials] = useSyncedState<SerialDTO[]>(initialSerials);
  const [brandModel, setBrandModel] = useState("");
  const [imeiOrSerial, setImeiOrSerial] = useState("");
  const [warrantyMonths, setWarrantyMonths] = useState("12");
  const [salePrice, setSalePrice] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useAutoDismissState(null, 4500);

  const reload = async () => {
    const res = await fetch(`/api/workspaces/${workspaceId}/imei`);
    if (res.ok) {
      const data = await res.json();
      setSerials(data.serials ?? []);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const res = await fetch(`/api/workspaces/${workspaceId}/imei`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          brandModel,
          imeiOrSerial,
          warrantyMonths: Number(warrantyMonths || 12),
          salePrice: Number(salePrice || 0),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Unable to register serial.");
        return;
      }
      await reload();
      setBrandModel("");
      setImeiOrSerial("");
      setSalePrice("");
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (id: string, status: string) => {
    await fetch(`/api/workspaces/${workspaceId}/imei`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status }),
    });
    await reload();
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-[var(--text-primary)]">
          IMEI &amp; Serial Registry
        </h1>
        <p className="text-xs text-[var(--text-muted)]">
          Unit-level IMEI/serial tracking, stock/sold/repair lifecycle, and warranty expiry dates.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Register Device Serial / IMEI</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="grid gap-3 sm:grid-cols-12">
            {error ? (
              <div className="sm:col-span-12 rounded-[8px] border border-[var(--semantic-negative)] bg-[var(--semantic-negative-soft)] px-3 py-2 text-xs text-[var(--semantic-negative)]">
                {error}
              </div>
            ) : null}

            <div className="sm:col-span-4">
              <Input
                label="Brand & Model"
                placeholder="Samsung Galaxy A55 5G"
                value={brandModel}
                onChange={(e) => setBrandModel(e.target.value)}
                required
              />
            </div>
            <div className="sm:col-span-3">
              <Input
                label="IMEI / Serial #"
                placeholder="358910091234567"
                value={imeiOrSerial}
                onChange={(e) => setImeiOrSerial(e.target.value)}
                required
              />
            </div>
            <div className="sm:col-span-2">
              <Input
                label="Warranty (Months)"
                type="number"
                min="0"
                value={warrantyMonths}
                onChange={(e) => setWarrantyMonths(e.target.value)}
              />
            </div>
            <div className="sm:col-span-2">
              <Input
                label="Sale Price (Rs.)"
                type="number"
                min="0"
                value={salePrice}
                onChange={(e) => setSalePrice(e.target.value)}
              />
            </div>
            <div className="flex items-end sm:col-span-1">
              <Button type="submit" fullWidth disabled={saving}>
                Add
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <TableContainer>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>IMEI / Serial</TableHead>
              <TableHead>Device / Model</TableHead>
              <TableHead numeric>Warranty (Mo)</TableHead>
              <TableHead>Warranty Expiry</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Update</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {serials.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="text-center text-xs text-[var(--text-muted)]">
                  No IMEI or serial units registered yet.
                </TableCell>
              </TableRow>
            ) : (
              serials.map((s) => (
                <TableRow key={s.id}>
                  <TableCell className="font-mono text-xs font-semibold tabular-nums">
                    {s.imeiOrSerial}
                  </TableCell>
                  <TableCell className="font-semibold">{s.brandModel}</TableCell>
                  <TableCell numeric>{s.warrantyMonths}</TableCell>
                  <TableCell className="text-xs text-[var(--text-muted)] tabular-nums">
                    {s.warrantyEndsAt
                      ? new Date(s.warrantyEndsAt).toLocaleDateString("en-PK")
                      : "No Warranty"}
                  </TableCell>
                  <TableCell>
                    <Badge
                      tone={
                        s.status === "IN_STOCK"
                          ? "positive"
                          : s.status === "IN_REPAIR"
                            ? "warning"
                            : "default"
                      }
                    >
                      {s.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <select
                      value={s.status}
                      onChange={(e) => void handleStatusChange(s.id, e.target.value)}
                      className="h-7 rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-card)] px-2 text-xs"
                    >
                      <option value="IN_STOCK">In Stock</option>
                      <option value="SOLD">Sold</option>
                      <option value="ON_INSTALLMENT">On Installment</option>
                      <option value="IN_REPAIR">In Repair</option>
                      <option value="RETURNED">Returned</option>
                    </select>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </TableContainer>
    </div>
  );
}
