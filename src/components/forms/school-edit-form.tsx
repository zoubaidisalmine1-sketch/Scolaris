"use client";

import Link from "next/link";
import { useFormState } from "react-dom";
import { updateSchool } from "@/app/actions/schools";
import { pick, type FormState } from "@/lib/form-state";
import { PLAN_LABELS } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Field } from "./field";
import { FormBanner } from "./form-banner";
import { SubmitButton } from "./submit-button";

export function SchoolEditForm({
  school,
}: {
  school: { id: number; name: string; status: string; plan: string; subscriptionEnd: string };
}) {
  const [state, action] = useFormState(updateSchool, {} as FormState);
  const { v, e } = pick(state, {
    name: school.name,
    status: school.status,
    plan: school.plan,
    subscriptionEnd: school.subscriptionEnd,
  });

  return (
    <Card>
      <CardContent>
        <form action={action} className="space-y-6" noValidate>
          <input type="hidden" name="id" value={school.id} />
          {state.ok && <p role="status" className="rounded-xl bg-success/10 px-3 py-2.5 text-sm text-success-foreground">{state.message}</p>}
          <FormBanner state={state} />
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Nom de l’école" htmlFor="name" error={e("name")}>
              <Input id="name" name="name" defaultValue={v("name")} autoComplete="organization" />
            </Field>
            <Field label="Statut" htmlFor="status" error={e("status")} hint="Une école archivée ne peut plus se connecter. Choisissez un autre statut pour la restaurer.">
              <Select id="status" name="status" defaultValue={v("status")}>
                <option value="trial">En essai</option>
                <option value="active">Active</option>
                <option value="suspended">Suspendue</option>
                <option value="archived">Archivée</option>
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
            <SubmitButton>Enregistrer</SubmitButton>
            <Link href="/ecoles" className={buttonVariants({ variant: "outline" })}>Retour aux écoles</Link>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
