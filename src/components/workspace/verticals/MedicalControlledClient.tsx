"use client";

import React, { useState } from "react";
import { useSyncedState } from "@/hooks/useSyncedState";
import { useAutoDismissState } from "@/hooks/useAutoDismissState";
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Input,
  Select,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui";

interface ControlledLogDTO {
  id: string;
  medicineName: string;
  patientName: string;
  patientCnic: string | null;
  prescriberName: string;
  prescriptionRef: string | null;
  quantityDispensed: number;
  dispensedAt: string;
}

export function MedicalControlledClient({
  workspaceId,
  batches,
  initialLogs,
}: {
  workspaceId: string;
  batches: Array<{ id: string; label: string; medicineName: string }>;
  initialLogs: ControlledLogDTO[];
}) {
  const [logs, setLogs] = useSyncedState<ControlledLogDTO[]>(initialLogs);
  const [batchId, setBatchId] = useState("");
  const [medicineName, setMedicineName] = useState("");
  const [patientName, setPatientName] = useState("");
  const [patientCnic, setPatientCnic] = useState("");
  const [prescriberName, setPrescriberName] = useState("");
  const [prescriptionRef, setPrescriptionRef] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useAutoDismissState(null, 4500);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const selected = batches.find((b) => b.id === batchId);
      const res = await fetch(`/api/workspaces/${workspaceId}/controlled-log`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          medicineBatchId: batchId,
          medicineName: selected?.medicineName ?? medicineName,
          patientName,
          patientCnic,
          prescriberName,
          prescriptionRef,
          quantityDispensed: Number(quantity || 1),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Unable to save dispensing log.");
        return;
      }
      setLogs((prev) => [data.log, ...prev]);
      setPatientName("");
      setPatientCnic("");
      setPrescriberName("");
      setPrescriptionRef("");
    } catch {
      setError("Network error while logging dispensing.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-[var(--text-primary)]">
          Controlled Drug Dispensing Log
        </h1>
        <p className="text-xs text-[var(--text-muted)]">
          Mandatory compliance register for regulated/prescription medicines (CNIC, doctor, batch, and bill #).
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Record Controlled Dispensing</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="grid gap-3 sm:grid-cols-12">
            {error ? (
              <div className="sm:col-span-12 rounded-[8px] border border-[var(--semantic-negative)] bg-[var(--semantic-negative-soft)] px-3 py-2 text-xs text-[var(--semantic-negative)]">
                {error}
              </div>
            ) : null}

            <div className="sm:col-span-4">
              <Select
                label="Batch (Optional)"
                value={batchId}
                onChange={(e) => setBatchId(e.target.value)}
              >
                <option value="">Manual Medicine Entry</option>
                {batches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.label}
                  </option>
                ))}
              </Select>
            </div>

            {!batchId ? (
              <div className="sm:col-span-4">
                <Input
                  label="Medicine Name"
                  placeholder="e.g. Xanax 0.5mg"
                  value={medicineName}
                  onChange={(e) => setMedicineName(e.target.value)}
                  required
                />
              </div>
            ) : null}

            <div className="sm:col-span-4">
              <Input
                label="Patient Name"
                value={patientName}
                onChange={(e) => setPatientName(e.target.value)}
                required
              />
            </div>

            <div className="sm:col-span-3">
              <Input
                label="Patient CNIC"
                placeholder="35202-1234567-1"
                value={patientCnic}
                onChange={(e) => setPatientCnic(e.target.value)}
                required
              />
            </div>

            <div className="sm:col-span-3">
              <Input
                label="Doctor / Prescriber"
                placeholder="Dr. Kamran"
                value={prescriberName}
                onChange={(e) => setPrescriberName(e.target.value)}
                required
              />
            </div>

            <div className="sm:col-span-2">
              <Input
                label="Rx / Bill #"
                placeholder="POS-1021"
                value={prescriptionRef}
                onChange={(e) => setPrescriptionRef(e.target.value)}
              />
            </div>

            <div className="sm:col-span-2">
              <Input
                label="Qty"
                type="number"
                min="1"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                required
              />
            </div>

            <div className="flex items-end sm:col-span-2">
              <Button type="submit" fullWidth disabled={saving}>
                {saving ? "Saving..." : "Log Entry"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <TableContainer>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Date</TableHead>
              <TableHead>Medicine</TableHead>
              <TableHead>Patient</TableHead>
              <TableHead>CNIC</TableHead>
              <TableHead>Prescriber</TableHead>
              <TableHead>Bill / Rx #</TableHead>
              <TableHead numeric>Qty</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {logs.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="text-center text-xs text-[var(--text-muted)]">
                  No controlled dispensing entries recorded yet.
                </TableCell>
              </TableRow>
            ) : (
              logs.map((l) => (
                <TableRow key={l.id}>
                  <TableCell className="text-xs text-[var(--text-muted)] tabular-nums">
                    {new Date(l.dispensedAt).toLocaleDateString("en-PK")}
                  </TableCell>
                  <TableCell className="font-semibold">{l.medicineName}</TableCell>
                  <TableCell>{l.patientName}</TableCell>
                  <TableCell className="font-mono text-xs tabular-nums">
                    {l.patientCnic ?? "—"}
                  </TableCell>
                  <TableCell>{l.prescriberName}</TableCell>
                  <TableCell className="font-mono text-xs">
                    {l.prescriptionRef ?? "—"}
                  </TableCell>
                  <TableCell numeric>{l.quantityDispensed}</TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </TableContainer>
    </div>
  );
}
