"use client";

import Link from "next/link";
import { useFormState } from "react-dom";
import { saveClass } from "@/app/actions/classes";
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
  klass?: { id: number; name: string; level: string; capacity: number; mainTeacherId: number | null; room: string };
};

export function ClassForm({ teachers, klass }: Props) {
  const [state, action] = useFormState(saveClass, {} as FormState);
  const { v, e } = pick(state, {
    name: klass?.name, level: klass?.level, capacity: klass ? String(klass.capacity) : "30",
    mainTeacherId: klass?.mainTeacherId ? String(klass.mainTeacherId) : "", room: klass?.room,
  });

  return (
    <Card>
      <CardContent>
        <form action={action} className="space-y-6" noValidate>
          {klass && <input type="hidden" name="id" value={klass.id} />}
          <FormBanner state={state} />

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Nom de la classe" htmlFor="name" error={e("name")} hint="Exemple : 3A">
              <Input id="name" name="name" defaultValue={v("name")} autoComplete="off" />
            </Field>
            <Field label="Niveau" htmlFor="level" error={e("level")} hint="Exemple : 3ème année">
              <Input id="level" name="level" defaultValue={v("level")} autoComplete="off" />
            </Field>
            <Field label="Capacité maximale" htmlFor="capacity" error={e("capacity")}>
              <Input id="capacity" name="capacity" type="number" min={1} max={100} defaultValue={v("capacity")} />
            </Field>
            <Field label="Salle" htmlFor="room" error={e("room")}>
              <Input id="room" name="room" defaultValue={v("room")} autoComplete="off" placeholder="Salle 4" />
            </Field>
            <Field label="Enseignant principal" htmlFor="mainTeacherId" error={e("mainTeacherId")} className="sm:col-span-2">
              <Select id="mainTeacherId" name="mainTeacherId" defaultValue={v("mainTeacherId")}>
                <option value="">Aucun enseignant principal</option>
                {teachers.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </Select>
            </Field>
          </div>

          <div className="flex gap-2">
            <SubmitButton>{klass ? "Enregistrer les modifications" : "Créer la classe"}</SubmitButton>
            <Link href="/classes" className={buttonVariants({ variant: "outline" })}>Annuler</Link>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
