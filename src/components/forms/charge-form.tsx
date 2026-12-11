"use client";

import { useState } from "react";
import Link from "next/link";
import { useFormState } from "react-dom";
import { createCharge } from "@/app/actions/payments";
import { pick, type FormState } from "@/lib/form-state";
import { CHARGE_TYPES, fmtMoney, tuitionSemesterAmount } from "@/lib/payments";
import { schoolYearForDate } from "@/lib/school-year";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Field } from "./field";
import { FormBanner } from "./form-banner";
import { SubmitButton } from "./submit-button";

type Props = {
  classes: { id: number; name: string; level: string; count: number }[];
  students: { id: number; label: string; level: string | null; pendingLevels: { schoolYear: string; level: string }[] }[];
};

export function ChargeForm({ classes, students }: Props) {
  const [state, action] = useFormState(createCharge, {} as FormState);
  const { v, e } = pick(state, { target: "", type: "SCOLARITE_S1", amount: "", dueDate: "" });
  const [target, setTarget] = useState(v("target"));
  const [type, setType] = useState(v("type"));
  const [manualAmount, setManualAmount] = useState(v("amount"));
  const [dueDate, setDueDate] = useState(v("dueDate"));
  const paymentYear = dueDate ? schoolYearForDate(new Date(`${dueDate}T00:00:00Z`)) : null;
  const selectedLevel = target.startsWith("CLASSE-")
    ? classes.find((c) => String(c.id) === target.slice(7))?.level ?? null
    : target.startsWith("ELEVE-")
      ? (() => {
          const student = students.find((s) => String(s.id) === target.slice(6));
          return student?.pendingLevels.find((pending) => pending.schoolYear === paymentYear)?.level ?? student?.level ?? null;
        })()
      : null;
  const isTuition = type.startsWith("SCOLARITE");
  const isBothSemesters = type === "SCOLARITE_BOTH" || type === "SCOLARITE";
  const semesterOne = selectedLevel ? tuitionSemesterAmount(selectedLevel, "SCOLARITE_S1") : null;
  const semesterTwo = selectedLevel ? tuitionSemesterAmount(selectedLevel, "SCOLARITE_S2") : null;
  const fixedAmount = type === "SCOLARITE_S1"
    ? semesterOne
    : type === "SCOLARITE_S2"
      ? semesterTwo
      : semesterOne != null && semesterTwo != null
        ? semesterOne + semesterTwo
        : null;

  return (
    <Card>
      <CardContent>
        <form action={action} className="space-y-6" noValidate>
          <FormBanner state={state} />

          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              label="Concerne" htmlFor="target" error={e("target")} className="sm:col-span-2"
              hint="Choisir une classe crée une échéance pour ses élèves actifs déjà inscrits ou en attente, s’ils ont un parent rattaché."
            >
              <Select id="target" name="target" value={target} onChange={(event) => setTarget(event.target.value)}>
                <option value="">Choisir…</option>
                <optgroup label="Toute une classe">
                  {classes.map((c) => <option key={c.id} value={`CLASSE-${c.id}`}>Classe {c.name} — {c.level} ({c.count} élèves)</option>)}
                </optgroup>
                <optgroup label="Un élève">
                  {students.map((s) => <option key={s.id} value={`ELEVE-${s.id}`}>{s.label}</option>)}
                </optgroup>
              </Select>
            </Field>
            <Field label="Type" htmlFor="type" error={e("type")}>
              <Select id="type" name="type" value={type} onChange={(event) => setType(event.target.value)}>
                {Object.entries(CHARGE_TYPES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </Select>
            </Field>
            <Field
              label="Montant par élève (TND)"
              htmlFor="amount"
              error={e("amount")}
              hint={isTuition ? "Tarif fixe selon le niveau ; les deux semestres créent deux échéances distinctes." : undefined}
            >
              {isTuition ? (
                <>
                  <input type="hidden" name="amount" value={fixedAmount ?? 1} />
                  <Input
                    id="amount"
                    value={fixedAmount == null
                      ? "Choisissez un niveau de classe"
                      : isBothSemesters
                        ? `${fmtMoney(semesterOne!)} + ${fmtMoney(semesterTwo!)} = ${fmtMoney(fixedAmount)}`
                        : String(fixedAmount)}
                    readOnly
                  />
                </>
              ) : (
                <Input
                  id="amount"
                  name="amount"
                  inputMode="decimal"
                  value={manualAmount}
                  onChange={(event) => setManualAmount(event.target.value)}
                  placeholder="450"
                />
              )}
            </Field>
            <Field label="Date d’échéance" htmlFor="dueDate" error={e("dueDate")}>
              <Input id="dueDate" name="dueDate" type="date" value={dueDate} onChange={(event) => setDueDate(event.target.value)} />
            </Field>
          </div>

          <div className="flex gap-2">
            <SubmitButton>Créer l’échéance</SubmitButton>
            <Link href="/paiements" className={buttonVariants({ variant: "outline" })}>Annuler</Link>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
