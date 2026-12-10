"use client";

import Link from "next/link";
import { useFormState } from "react-dom";
import { saveEvent } from "@/app/actions/calendar";
import { pick, type FormState } from "@/lib/form-state";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Field } from "./field";
import { FormBanner } from "./form-banner";
import { SubmitButton } from "./submit-button";

type Props = {
  classes: { id: number; name: string }[];
  event?: { id: number; title: string; type: string; start: string; end: string; classId: number | null; description: string };
};

export function EventForm({ classes, event }: Props) {
  const [state, action] = useFormState(saveEvent, {} as FormState);
  const { v, e } = pick(state, {
    title: event?.title, type: event?.type ?? "EVENEMENT", start: event?.start, end: event?.end,
    classId: event?.classId ? String(event.classId) : "", description: event?.description,
  });

  return (
    <Card>
      <CardContent>
        <form action={action} className="space-y-6" noValidate>
          {event && <input type="hidden" name="id" value={event.id} />}
          <FormBanner state={state} />

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Titre" htmlFor="title" error={e("title")}>
              <Input id="title" name="title" defaultValue={v("title")} autoComplete="off" />
            </Field>
            <Field label="Type" htmlFor="type" error={e("type")}>
              <Select id="type" name="type" defaultValue={v("type")}>
                <option value="VACANCES">Vacances</option>
                <option value="FERIE">Jour férié</option>
                <option value="EXAMEN">Examen</option>
                <option value="EVENEMENT">Événement</option>
              </Select>
            </Field>
            <Field label="Date de début" htmlFor="start" error={e("start")}>
              <Input id="start" name="start" type="date" defaultValue={v("start")} />
            </Field>
            <Field label="Date de fin" htmlFor="end" error={e("end")} hint="Même date que le début pour un événement d’un jour.">
              <Input id="end" name="end" type="date" defaultValue={v("end")} />
            </Field>
            <Field label="Concerne" htmlFor="classId" error={e("classId")} className="sm:col-span-2">
              <Select id="classId" name="classId" defaultValue={v("classId")}>
                <option value="">Toute l’école</option>
                {classes.map((c) => <option key={c.id} value={c.id}>Classe {c.name} uniquement</option>)}
              </Select>
            </Field>
            <Field label="Description (facultative)" htmlFor="description" error={e("description")} className="sm:col-span-2">
              <Input id="description" name="description" maxLength={500} defaultValue={v("description")} autoComplete="off" />
            </Field>
          </div>

          <div className="flex gap-2">
            <SubmitButton>{event ? "Enregistrer les modifications" : "Créer l’événement"}</SubmitButton>
            <Link href="/calendrier" className={buttonVariants({ variant: "outline" })}>Annuler</Link>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
