"use client";

import Link from "next/link";
import { useFormState } from "react-dom";
import { createSchool } from "@/app/actions/schools";
import { pick, type FormState } from "@/lib/form-state";
import { PLAN_LABELS } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { CredentialsNotice } from "@/components/forms/credentials-notice";
import { Field } from "./field";
import { FormBanner } from "./form-banner";
import { SubmitButton } from "./submit-button";

export function SchoolForm() {
  const [state, action] = useFormState(createSchool, {} as FormState);
  const { v, e } = pick(state, { status: "trial", plan: "basic" });

  if (state.credentials) {
    return (
      <CredentialsNotice
        message={state.message}
        credentials={state.credentials}
        link={state.link}
        againHref="/ecoles/nouvelle"
        againLabel="Ajouter une autre école"
      />
    );
  }

  return (
    <Card>
      <CardContent>
        <form action={action} className="space-y-6" noValidate>
          <FormBanner state={state} />
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Nom de l’école" htmlFor="name" error={e("name")}>
              <Input id="name" name="name" defaultValue={v("name")} autoComplete="organization" />
            </Field>
            <Field label="Nom de l’administrateur" htmlFor="adminName" error={e("adminName")}>
              <Input id="adminName" name="adminName" defaultValue={v("adminName")} autoComplete="name" />
            </Field>
            <Field label="E-mail de l’administrateur" htmlFor="adminEmail" error={e("adminEmail")}>
              <Input id="adminEmail" name="adminEmail" type="email" defaultValue={v("adminEmail")} autoComplete="email" />
            </Field>
            <Field label="Statut" htmlFor="status" error={e("status")}>
              <Select id="status" name="status" defaultValue={v("status")}>
                <option value="trial">En essai</option>
                <option value="active">Active</option>
                <option value="suspended">Suspendue</option>
              </Select>
            </Field>
            <Field label="Formule" htmlFor="plan" error={e("plan")}>
              <Select id="plan" name="plan" defaultValue={v("plan")}>
                {Object.entries(PLAN_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </Select>
            </Field>
            <Field label="Fin d’abonnement (facultatif)" htmlFor="subscriptionEnd" error={e("subscriptionEnd")}>
              <Input id="subscriptionEnd" name="subscriptionEnd" type="date" defaultValue={v("subscriptionEnd")} />
            </Field>
          </div>
          <div className="flex gap-2">
            <SubmitButton>Créer l’école</SubmitButton>
            <Link href="/ecoles" className={buttonVariants({ variant: "outline" })}>Annuler</Link>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
