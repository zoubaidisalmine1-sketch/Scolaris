"use client";

import Link from "next/link";
import { useFormState } from "react-dom";
import { saveSubject } from "@/app/actions/subjects";
import { pick, type FormState } from "@/lib/form-state";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Field } from "./field";
import { FormBanner } from "./form-banner";
import { SubmitButton } from "./submit-button";

type Props = {
  teachers: { id: number; name: string }[];
  subject?: { id: number; name: string; coefficient: number; teacherId: number | null };
};

export function SubjectForm({ teachers, subject }: Props) {
  const [state, action] = useFormState(saveSubject, {} as FormState);
  const { v, e } = pick(state, {
    name: subject?.name, coefficient: subject ? String(subject.coefficient).replace(".", ",") : "1",
    teacherId: subject?.teacherId ? String(subject.teacherId) : "",
  });

  return (
    <Card>
      <CardContent>
        <form action={action} className="space-y-6" noValidate>
          {subject && <input type="hidden" name="id" value={subject.id} />}
          <FormBanner state={state} />

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Nom de la matière" htmlFor="name" error={e("name")} hint="Exemple : Mathématiques">
              <Input id="name" name="name" defaultValue={v("name")} autoComplete="off" />
            </Field>
            <Field label="Coefficient" htmlFor="coefficient" error={e("coefficient")} hint="Pondère la matière dans la moyenne sur 20.">
              <Input id="coefficient" name="coefficient" inputMode="decimal" defaultValue={v("coefficient")} />
            </Field>
            <Field label="Enseignant" htmlFor="teacherId" error={e("teacherId")} className="sm:col-span-2">
              <Select id="teacherId" name="teacherId" defaultValue={v("teacherId")}>
                <option value="">Aucun enseignant référent</option>
                {teachers.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </Select>
            </Field>
          </div>

          <div className="flex gap-2">
            <SubmitButton>{subject ? "Enregistrer les modifications" : "Créer la matière"}</SubmitButton>
            <Link href="/matieres" className={buttonVariants({ variant: "outline" })}>Annuler</Link>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
