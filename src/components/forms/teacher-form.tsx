"use client";

import Link from "next/link";
import { useFormState } from "react-dom";
import { saveTeacher } from "@/app/actions/teachers";
import { pick, type FormState } from "@/lib/form-state";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Field } from "./field";
import { FormBanner } from "./form-banner";
import { SubmitButton } from "./submit-button";
import { CheckboxList } from "./checkbox-list";
import { CredentialsNotice } from "./credentials-notice";

type Props = {
  subjects: { id: number; name: string }[];
  classes: { id: number; name: string }[];
  teacher?: {
    id: number; firstName: string; lastName: string; email: string; phone: string;
    subjectIds: number[]; classIds: number[];
  };
};

export function TeacherForm({ subjects, classes, teacher }: Props) {
  const [state, action] = useFormState(saveTeacher, {} as FormState);
  const { v, l, e } = pick(state, {
    firstName: teacher?.firstName, lastName: teacher?.lastName, email: teacher?.email, phone: teacher?.phone,
    subjectIds: teacher?.subjectIds.map(String), classIds: teacher?.classIds.map(String),
  });

  if (state.ok && state.credentials) {
    return (
      <CredentialsNotice
        message={state.message} credentials={state.credentials} link={state.link}
        againHref="/enseignants/nouveau" againLabel="Créer un autre enseignant"
      />
    );
  }

  return (
    <Card>
      <CardContent>
        <form action={action} className="space-y-6" noValidate>
          {teacher && <input type="hidden" name="id" value={teacher.id} />}
          <FormBanner state={state} />

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Prénom" htmlFor="firstName" error={e("firstName")}>
              <Input id="firstName" name="firstName" defaultValue={v("firstName")} autoComplete="off" />
            </Field>
            <Field label="Nom" htmlFor="lastName" error={e("lastName")}>
              <Input id="lastName" name="lastName" defaultValue={v("lastName")} autoComplete="off" />
            </Field>
            <Field label="Adresse e-mail" htmlFor="email" error={e("email")} hint="Sert d’identifiant de connexion.">
              <Input id="email" name="email" type="email" defaultValue={v("email")} autoComplete="off" />
            </Field>
            <Field label="Téléphone" htmlFor="phone" error={e("phone")}>
              <Input id="phone" name="phone" type="tel" defaultValue={v("phone")} placeholder="+216 20 123 456" />
            </Field>
          </div>

          <Field label="Matières enseignées" error={e("subjectIds")}>
            <CheckboxList
              name="subjectIds" checked={l("subjectIds")} emptyText="Aucune matière. Créez d’abord des matières."
              options={subjects.map((s) => ({ id: s.id, label: s.name }))}
            />
          </Field>

          <Field label="Classes assignées" error={e("classIds")} hint="L’enseignant enseigne chaque matière cochée dans chaque classe cochée.">
            <CheckboxList
              name="classIds" checked={l("classIds")} emptyText="Aucune classe. Créez d’abord des classes."
              options={classes.map((c) => ({ id: c.id, label: c.name }))}
            />
          </Field>

          <div className="flex gap-2">
            <SubmitButton>{teacher ? "Enregistrer les modifications" : "Créer l’enseignant"}</SubmitButton>
            <Link href="/enseignants" className={buttonVariants({ variant: "outline" })}>Annuler</Link>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
