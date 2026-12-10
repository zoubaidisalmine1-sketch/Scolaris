"use client";

import Link from "next/link";
import { useFormState } from "react-dom";
import { createCharge } from "@/app/actions/payments";
import { pick, type FormState } from "@/lib/form-state";
import { PAYMENT_TYPES } from "@/lib/payments";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Field } from "./field";
import { FormBanner } from "./form-banner";
import { SubmitButton } from "./submit-button";

type Props = {
  classes: { id: number; name: string; count: number }[];
  students: { id: number; label: string }[];
};

export function ChargeForm({ classes, students }: Props) {
  const [state, action] = useFormState(createCharge, {} as FormState);
  const { v, e } = pick(state, { target: "", type: "SCOLARITE", amount: "", dueDate: "" });

  return (
    <Card>
      <CardContent>
        <form action={action} className="space-y-6" noValidate>
          <FormBanner state={state} />

          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              label="Concerne" htmlFor="target" error={e("target")} className="sm:col-span-2"
              hint="Choisir une classe crée une échéance pour chacun de ses élèves actifs (qui ont un parent rattaché)."
            >
              <Select id="target" name="target" defaultValue={v("target")}>
                <option value="">Choisir…</option>
                <optgroup label="Toute une classe">
                  {classes.map((c) => <option key={c.id} value={`CLASSE-${c.id}`}>Classe {c.name} ({c.count} élèves)</option>)}
                </optgroup>
                <optgroup label="Un élève">
                  {students.map((s) => <option key={s.id} value={`ELEVE-${s.id}`}>{s.label}</option>)}
                </optgroup>
              </Select>
            </Field>
            <Field label="Type" htmlFor="type" error={e("type")}>
              <Select id="type" name="type" defaultValue={v("type")}>
                {Object.entries(PAYMENT_TYPES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </Select>
            </Field>
            <Field label="Montant par élève (TND)" htmlFor="amount" error={e("amount")}>
              <Input id="amount" name="amount" inputMode="decimal" defaultValue={v("amount")} placeholder="450" />
            </Field>
            <Field label="Date d’échéance" htmlFor="dueDate" error={e("dueDate")}>
              <Input id="dueDate" name="dueDate" type="date" defaultValue={v("dueDate")} />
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
