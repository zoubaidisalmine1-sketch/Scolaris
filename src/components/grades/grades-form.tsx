"use client";

import { useState } from "react";
import { useFormState } from "react-dom";
import { CheckCircle2 } from "lucide-react";
import { saveGrades } from "@/app/actions/grades";
import type { FormState } from "@/lib/form-state";
import { Input } from "@/components/ui/input";
import { Table, Th, Td } from "@/components/common/table";
import { FormBanner } from "@/components/forms/form-banner";
import { SubmitButton } from "@/components/forms/submit-button";

export type GradeRowInput = { id: number; name: string; matricule: string; value: string };

const parse = (v: string) => (v.trim() === "" ? null : Number(v.replace(",", ".")));

export function GradesForm({ controlId, rows: initial }: { controlId: number; rows: GradeRowInput[] }) {
  const [state, action] = useFormState(saveGrades, {} as FormState);
  const [rows, setRows] = useState(initial);

  const values = rows.map((r) => parse(r.value));
  const invalid = values.some((v) => v != null && (Number.isNaN(v) || v < 0 || v > 20));
  const entered = values.filter((v): v is number => v != null && !Number.isNaN(v) && v >= 0 && v <= 20);
  const average = entered.length ? entered.reduce((a, b) => a + b, 0) / entered.length : null;

  const payload = JSON.stringify(rows.map((r, i) => ({ studentId: r.id, value: values[i] != null && !Number.isNaN(values[i]) ? values[i] : null })));

  return (
    <form action={action} className="space-y-4" noValidate>
      <input type="hidden" name="controlId" value={controlId} />
      <input type="hidden" name="payload" value={payload} />

      <FormBanner state={state} />
      {state.ok && (
        <div role="status" className="flex items-start gap-2 rounded-xl bg-success/10 px-3 py-2.5 text-sm text-success-foreground">
          <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden />
          <span>{state.message}</span>
        </div>
      )}

      <p className="text-sm text-muted-foreground">
        {entered.length} note(s) saisie(s) sur {rows.length}
        {average != null && <> · moyenne de l’évaluation : <span className="font-medium text-foreground">{average.toFixed(2).replace(".", ",")}/20</span></>}
        . Laissez vide un élève non noté (absent à l’évaluation).
      </p>

      <Table>
        <thead><tr><Th>Élève</Th><Th className="w-40">Note /20</Th></tr></thead>
        <tbody>
          {rows.map((r, i) => {
            const v = values[i];
            const bad = v != null && (Number.isNaN(v) || v < 0 || v > 20);
            return (
              <tr key={r.id}>
                <Td>
                  <p className="font-medium">{r.name}</p>
                  <p className="font-mono text-xs text-muted-foreground">{r.matricule}</p>
                </Td>
                <Td>
                  <Input
                    aria-label={`Note de ${r.name}`} aria-invalid={bad} inputMode="decimal" className={`h-9 w-28 ${bad ? "border-danger" : ""}`}
                    placeholder="—" value={r.value}
                    onChange={(e) => setRows((rs) => rs.map((x) => (x.id === r.id ? { ...x, value: e.target.value } : x)))}
                  />
                  {bad && <p role="alert" className="mt-1 text-xs text-danger-foreground">Entre 0 et 20.</p>}
                </Td>
              </tr>
            );
          })}
        </tbody>
      </Table>

      <SubmitButton disabled={invalid}>Enregistrer les notes</SubmitButton>
    </form>
  );
}
