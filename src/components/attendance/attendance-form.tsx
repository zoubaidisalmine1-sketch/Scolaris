"use client";

import { useState } from "react";
import { useFormState } from "react-dom";
import { CheckCircle2 } from "lucide-react";
import { saveAttendance } from "@/app/actions/attendance";
import type { FormState } from "@/lib/form-state";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Table, Th, Td } from "@/components/common/table";
import { FormBanner } from "@/components/forms/form-banner";
import { SubmitButton } from "@/components/forms/submit-button";

export type AppelRow = {
  id: number;
  name: string;
  matricule: string;
  status: "PRESENT" | "ABSENT" | "RETARD";
  justified: boolean;
  minutes: string;
  reason: string;
};

const OPTIONS: { value: AppelRow["status"]; label: string }[] = [
  { value: "PRESENT", label: "Présent" },
  { value: "ABSENT", label: "Absent" },
  { value: "RETARD", label: "Retard" },
];

export function AttendanceForm({
  classId, subjectId, date, rows: initial,
}: { classId: number; subjectId: number; date: string; rows: AppelRow[] }) {
  const [state, action] = useFormState(saveAttendance, {} as FormState);
  const [rows, setRows] = useState(initial);

  const update = (id: number, patch: Partial<AppelRow>) =>
    setRows((rs) => rs.map((r) => (r.id === id ? { ...r, ...patch } : r)));

  const missing = rows.filter((r) => r.status === "RETARD" && !(Number(r.minutes) >= 1));
  const count = (s: AppelRow["status"]) => rows.filter((r) => r.status === s).length;

  const payload = JSON.stringify(
    rows.map((r) => ({
      studentId: r.id,
      status: r.status,
      justified: r.justified,
      minutes: r.status === "RETARD" ? Number(r.minutes) || null : null,
      reason: r.status === "PRESENT" ? null : r.reason.trim() || null,
    }))
  );

  return (
    <form action={action} className="space-y-4" noValidate>
      <input type="hidden" name="classId" value={classId} />
      <input type="hidden" name="subjectId" value={subjectId} />
      <input type="hidden" name="date" value={date} />
      <input type="hidden" name="payload" value={payload} />

      <FormBanner state={state} />
      {state.ok && (
        <div role="status" className="flex items-start gap-2 rounded-xl bg-success/10 px-3 py-2.5 text-sm text-success-foreground">
          <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden />
          <span>{state.message}</span>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          <span className="font-medium text-foreground">{count("PRESENT")}</span> présent(s) ·{" "}
          <span className="font-medium text-foreground">{count("ABSENT")}</span> absent(s) ·{" "}
          <span className="font-medium text-foreground">{count("RETARD")}</span> retard(s)
        </p>
        <Button
          type="button" variant="outline" size="sm"
          onClick={() => setRows((rs) => rs.map((r) => ({ ...r, status: "PRESENT", justified: false, minutes: "", reason: "" })))}
        >
          Tous présents
        </Button>
      </div>

      <Table>
        <thead>
          <tr><Th>Élève</Th><Th>Présence</Th><Th>Détails</Th></tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id}>
              <Td>
                <p className="font-medium">{r.name}</p>
                <p className="font-mono text-xs text-muted-foreground">{r.matricule}</p>
              </Td>
              <Td>
                <fieldset className="flex gap-3">
                  <legend className="sr-only">Présence de {r.name}</legend>
                  {OPTIONS.map((o) => (
                    <label key={o.value} className="flex items-center gap-1.5 text-sm">
                      <input
                        type="radio" name={`presence-${r.id}`} value={o.value}
                        checked={r.status === o.value}
                        onChange={() => update(r.id, { status: o.value })}
                        className="size-4 accent-primary"
                      />
                      {o.label}
                    </label>
                  ))}
                </fieldset>
              </Td>
              <Td>
                {r.status === "PRESENT" ? (
                  <span className="text-muted-foreground">—</span>
                ) : (
                  <div className="flex flex-wrap items-center gap-2">
                    {r.status === "ABSENT" ? (
                      <Select
                        aria-label={`Justification de l’absence de ${r.name}`} className="h-9 w-40"
                        value={r.justified ? "oui" : "non"}
                        onChange={(e) => update(r.id, { justified: e.target.value === "oui" })}
                      >
                        <option value="non">Non justifiée</option>
                        <option value="oui">Justifiée</option>
                      </Select>
                    ) : (
                      <Input
                        aria-label={`Minutes de retard de ${r.name}`} className="h-9 w-24" type="number" min={1} max={180}
                        placeholder="Minutes" value={r.minutes} onChange={(e) => update(r.id, { minutes: e.target.value })}
                      />
                    )}
                    <Input
                      aria-label={`Motif pour ${r.name}`} className="h-9 min-w-[180px] flex-1" maxLength={200}
                      placeholder="Motif (facultatif)" value={r.reason} onChange={(e) => update(r.id, { reason: e.target.value })}
                    />
                  </div>
                )}
              </Td>
            </tr>
          ))}
        </tbody>
      </Table>

      {missing.length > 0 && (
        <p role="alert" className="text-sm text-danger-foreground">
          Indiquez la durée du retard (en minutes) pour : {missing.map((m) => m.name).join(", ")}.
        </p>
      )}

      <SubmitButton disabled={missing.length > 0}>Enregistrer l’appel</SubmitButton>
    </form>
  );
}
