"use client";

import { useFormState } from "react-dom";
import { CheckCircle2 } from "lucide-react";
import { saveSchoolSettings } from "@/app/actions/settings";
import { pick, type FormState } from "@/lib/form-state";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Field } from "./field";
import { FormBanner } from "./form-banner";
import { SubmitButton } from "./submit-button";

export function SettingsForm({
  schoolName,
  adminName,
  adminEmail,
}: {
  schoolName: string;
  adminName: string;
  adminEmail: string;
}) {
  const [state, action] = useFormState(saveSchoolSettings, {} as FormState);
  const { v, e } = pick(state, { schoolName, adminName, adminEmail });

  return (
    <form action={action} className="space-y-4" noValidate>
      {state.ok && (
        <div role="status" className="flex items-center gap-2 rounded-xl bg-success/10 px-3 py-2.5 text-sm text-success-foreground">
          <CheckCircle2 className="size-4 shrink-0" aria-hidden />
          <span>{state.message}</span>
        </div>
      )}
      <FormBanner state={state} />

      <Card>
        <CardHeader><CardTitle>Établissement</CardTitle></CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <Field label="Nom de l’école" htmlFor="schoolName" error={e("schoolName")}>
            <Input id="schoolName" name="schoolName" defaultValue={v("schoolName")} autoComplete="organization" />
          </Field>
          <Field label="Devise" htmlFor="currency" hint="La devise des paiements est fixée en dinar tunisien.">
            <Input id="currency" value="TND" readOnly disabled />
          </Field>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Compte administrateur</CardTitle></CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <Field label="Nom" htmlFor="adminName" error={e("adminName")}>
            <Input id="adminName" name="adminName" defaultValue={v("adminName")} autoComplete="name" />
          </Field>
          <Field label="Adresse e-mail" htmlFor="adminEmail" error={e("adminEmail")}>
            <Input id="adminEmail" name="adminEmail" type="email" defaultValue={v("adminEmail")} autoComplete="email" />
          </Field>
          <Field label="Mot de passe actuel" htmlFor="currentPassword" error={e("currentPassword")} hint="Requis pour confirmer les modifications.">
            <Input id="currentPassword" name="currentPassword" type="password" autoComplete="current-password" />
          </Field>
          <div className="hidden sm:block" />
          <Field label="Nouveau mot de passe (facultatif)" htmlFor="newPassword" error={e("newPassword")} hint="8 caractères minimum. Laissez vide pour le conserver.">
            <Input id="newPassword" name="newPassword" type="password" autoComplete="new-password" />
          </Field>
          <Field label="Confirmer le nouveau mot de passe" htmlFor="confirmPassword" error={e("confirmPassword")}>
            <Input id="confirmPassword" name="confirmPassword" type="password" autoComplete="new-password" />
          </Field>
        </CardContent>
      </Card>

      <SubmitButton>Enregistrer les paramètres</SubmitButton>
    </form>
  );
}
