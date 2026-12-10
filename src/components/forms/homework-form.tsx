"use client";

import Link from "next/link";
import { useFormState } from "react-dom";
import { saveHomework } from "@/app/actions/homework";
import { pick, type FormState } from "@/lib/form-state";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Field } from "./field";
import { FormBanner } from "./form-banner";
import { SubmitButton } from "./submit-button";

type Props = {
  courses: { key: string; label: string }[];
  today: string;
  homework?: { id: number; cours: string; title: string; instructions: string; dueDate: string; dueTime: string; fileName: string | null };
};

export function HomeworkForm({ courses, today, homework }: Props) {
  const [state, action] = useFormState(saveHomework, {} as FormState);
  const { v, e } = pick(state, {
    cours: homework?.cours ?? "", title: homework?.title, instructions: homework?.instructions,
    dueDate: homework?.dueDate, dueTime: homework?.dueTime ?? "23:59",
  });

  return (
    <Card>
      <CardContent>
        <form action={action} className="space-y-6" noValidate>
          {homework && <input type="hidden" name="id" value={homework.id} />}
          <FormBanner state={state} />

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Classe et matière" htmlFor="cours" error={e("cours")} className="sm:col-span-2">
              {homework ? (
                <>
                  <input type="hidden" name="cours" value={homework.cours} />
                  <Input value={courses.find((c) => c.key === homework.cours)?.label ?? ""} disabled readOnly />
                </>
              ) : (
                <Select id="cours" name="cours" defaultValue={v("cours")} required>
                  <option value="">Choisir…</option>
                  {courses.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}
                </Select>
              )}
            </Field>
            <Field label="Titre" htmlFor="title" error={e("title")} className="sm:col-span-2">
              <Input id="title" name="title" defaultValue={v("title")} autoComplete="off" />
            </Field>
            <Field label="Date limite (obligatoire)" htmlFor="dueDate" error={e("dueDate")}>
              <Input id="dueDate" name="dueDate" type="date" min={homework ? undefined : today} defaultValue={v("dueDate")} required />
            </Field>
            <Field label="Heure limite (obligatoire)" htmlFor="dueTime" error={e("dueTime")} hint="Heure de Tunis. Après cette heure, les élèves ne peuvent plus remettre leur travail.">
              <Input id="dueTime" name="dueTime" type="time" defaultValue={v("dueTime")} required />
            </Field>
            <Field label="Consignes" htmlFor="instructions" error={e("instructions")} className="sm:col-span-2">
              <textarea
                id="instructions" name="instructions" rows={5} maxLength={2000} defaultValue={v("instructions")}
                className="flex w-full rounded-xl border border-input bg-card px-3 py-2 text-sm placeholder:text-muted-foreground focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/25"
              />
            </Field>
            <Field
              label="Fichier joint (facultatif)" htmlFor="file" error={e("file")} className="sm:col-span-2"
              hint="PDF, Word, PowerPoint, Excel, texte, PNG ou JPG — 5 Mo maximum."
            >
              <Input id="file" name="file" type="file" accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt,.png,.jpg,.jpeg" className="h-auto py-2" />
            </Field>
            {homework?.fileName && (
              <label className="flex items-center gap-2 text-sm sm:col-span-2">
                <input type="checkbox" name="removeFile" className="size-4 accent-primary" />
                Supprimer le fichier actuel ({homework.fileName})
              </label>
            )}
          </div>

          <div className="flex gap-2">
            <SubmitButton>{homework ? "Enregistrer les modifications" : "Publier le devoir"}</SubmitButton>
            <Link href="/devoirs" className={buttonVariants({ variant: "outline" })}>Annuler</Link>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
