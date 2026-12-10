"use client";

import Link from "next/link";
import { useFormState } from "react-dom";
import { saveSanction } from "@/app/actions/sanctions";
import { pick, type FormState } from "@/lib/form-state";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Field } from "./field";
import { FormBanner } from "./form-banner";
import { SubmitButton } from "./submit-button";

type Props = {
  students: { id: number; label: string }[];
  today: string;
};

export function SanctionForm({ students, today }: Props) {
  const [state, action] = useFormState(saveSanction, {} as FormState);
  const { v, e } = pick(state, { studentId: "", type: "", reason: "", date: today });

  return (
    <Card>
      <CardContent>
        <form action={action} className="space-y-6" noValidate>
          <FormBanner state={state} />

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Élève" htmlFor="studentId" error={e("studentId")} className="sm:col-span-2">
              <Select id="studentId" name="studentId" defaultValue={v("studentId")}>
                <option value="">Choisir un élève…</option>
                {students.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
              </Select>
            </Field>
            <Field label="Type de sanction" htmlFor="type" error={e("type")}>
              <Select id="type" name="type" defaultValue={v("type")}>
                <option value="">Choisir…</option>
                <option value="AVERTISSEMENT">Avertissement</option>
                <option value="RETENUE">Retenue</option>
                <option value="EXCLUSION">Exclusion</option>
              </Select>
            </Field>
            <Field label="Date" htmlFor="date" error={e("date")}>
              <Input id="date" name="date" type="date" max={today} defaultValue={v("date")} />
            </Field>
            <Field label="Motif" htmlFor="reason" error={e("reason")} className="sm:col-span-2" hint="Décrivez les faits de manière précise et factuelle.">
              <textarea
                id="reason" name="reason" rows={4} maxLength={500} defaultValue={v("reason")}
                className="flex w-full rounded-xl border border-input bg-card px-3 py-2 text-sm placeholder:text-muted-foreground focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/25"
              />
            </Field>
          </div>

          <div className="flex gap-2">
            <SubmitButton>Enregistrer la sanction</SubmitButton>
            <Link href="/sanctions" className={buttonVariants({ variant: "outline" })}>Annuler</Link>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
