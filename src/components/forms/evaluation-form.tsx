"use client";

import Link from "next/link";
import { useFormState } from "react-dom";
import { saveEvaluation } from "@/app/actions/evaluations";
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
  evaluation?: { id: number; cours: string; title: string; type: string; date: string; durationMin: number; coefficient: number };
};

export function EvaluationForm({ courses, today, evaluation }: Props) {
  const [state, action] = useFormState(saveEvaluation, {} as FormState);
  const { v, e } = pick(state, {
    cours: evaluation?.cours ?? "", title: evaluation?.title, type: evaluation?.type ?? "CONTROLE",
    date: evaluation?.date ?? today, durationMin: evaluation ? String(evaluation.durationMin) : "60",
    coefficient: evaluation ? String(evaluation.coefficient).replace(".", ",") : "1",
  });

  return (
    <Card>
      <CardContent>
        <form action={action} className="space-y-6" noValidate>
          {evaluation && <input type="hidden" name="id" value={evaluation.id} />}
          <FormBanner state={state} />

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Classe et matière" htmlFor="cours" error={e("cours")} className="sm:col-span-2">
              {evaluation ? (
                <>
                  <input type="hidden" name="cours" value={evaluation.cours} />
                  <Input value={courses.find((c) => c.key === evaluation.cours)?.label ?? ""} disabled readOnly />
                </>
              ) : (
                <Select id="cours" name="cours" defaultValue={v("cours")}>
                  <option value="">Choisir…</option>
                  {courses.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}
                </Select>
              )}
            </Field>
            <Field label="Intitulé" htmlFor="title" error={e("title")} hint="Exemple : Contrôle 2 — Les fractions">
              <Input id="title" name="title" defaultValue={v("title")} autoComplete="off" />
            </Field>
            <Field label="Type" htmlFor="type" error={e("type")}>
              <Select id="type" name="type" defaultValue={v("type")}>
                <option value="DEVOIR">Devoir</option>
                <option value="CONTROLE">Contrôle</option>
                <option value="ORAL">Oral</option>
                <option value="TP">TP</option>
              </Select>
            </Field>
            <Field label="Date" htmlFor="date" error={e("date")}>
              <Input id="date" name="date" type="date" defaultValue={v("date")} />
            </Field>
            <Field label="Durée (minutes)" htmlFor="durationMin" error={e("durationMin")}>
              <Input id="durationMin" name="durationMin" type="number" min={5} max={300} defaultValue={v("durationMin")} />
            </Field>
            <Field label="Coefficient" htmlFor="coefficient" error={e("coefficient")} hint="Poids de cette évaluation dans la moyenne de la matière.">
              <Input id="coefficient" name="coefficient" inputMode="decimal" defaultValue={v("coefficient")} />
            </Field>
          </div>

          {e("confirm") && (
            <label className="flex items-start gap-2 rounded-xl bg-warning/15 px-3 py-2.5 text-sm text-warning-foreground">
              <input type="checkbox" name="confirm" className="mt-0.5 size-4 accent-primary" />
              <span>Je confirme : cette classe aura plus de 2 contrôles le même jour.</span>
            </label>
          )}

          <div className="flex gap-2">
            <SubmitButton>{evaluation ? "Enregistrer les modifications" : "Créer l’évaluation"}</SubmitButton>
            <Link href="/controles" className={buttonVariants({ variant: "outline" })}>Annuler</Link>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
