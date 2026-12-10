"use client";

import Link from "next/link";
import { useFormState } from "react-dom";
import { saveSlot } from "@/app/actions/schedule";
import { pick, type FormState } from "@/lib/form-state";
import { DAYS } from "@/lib/teacher-access";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Field } from "./field";
import { FormBanner } from "./form-banner";
import { SubmitButton } from "./submit-button";

type Props = {
  classId: number;
  className: string;
  defaultRoom: string;
  courses: { key: string; label: string }[]; // « matière-enseignant »
  slot?: { id: number; cours: string; dayOfWeek: number; startTime: string; endTime: string; room: string };
};

export function SlotForm({ classId, className, defaultRoom, courses, slot }: Props) {
  const [state, action] = useFormState(saveSlot, {} as FormState);
  const { v, e } = pick(state, {
    cours: slot?.cours ?? "", dayOfWeek: slot ? String(slot.dayOfWeek) : "", startTime: slot?.startTime ?? "08:00",
    endTime: slot?.endTime ?? "09:00", room: slot?.room ?? defaultRoom,
  });

  return (
    <Card>
      <CardContent>
        <form action={action} className="space-y-6" noValidate>
          {slot && <input type="hidden" name="id" value={slot.id} />}
          <input type="hidden" name="classId" value={classId} />
          <FormBanner state={state} />
          <p className="text-sm text-muted-foreground">Classe : <span className="font-medium text-foreground">{className}</span></p>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Matière et enseignant" htmlFor="cours" error={e("cours")} className="sm:col-span-2">
              <Select id="cours" name="cours" defaultValue={v("cours")}>
                <option value="">Choisir…</option>
                {courses.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}
              </Select>
            </Field>
            <Field label="Jour" htmlFor="dayOfWeek" error={e("dayOfWeek")}>
              <Select id="dayOfWeek" name="dayOfWeek" defaultValue={v("dayOfWeek")}>
                <option value="">Choisir…</option>
                {DAYS.map((d) => <option key={d.value} value={d.value}>{d.label}</option>)}
              </Select>
            </Field>
            <Field label="Salle" htmlFor="room" error={e("room")}>
              <Input id="room" name="room" defaultValue={v("room")} autoComplete="off" />
            </Field>
            <Field label="Début" htmlFor="startTime" error={e("startTime")}>
              <Input id="startTime" name="startTime" type="time" defaultValue={v("startTime")} />
            </Field>
            <Field label="Fin" htmlFor="endTime" error={e("endTime")}>
              <Input id="endTime" name="endTime" type="time" defaultValue={v("endTime")} />
            </Field>
          </div>

          <div className="flex gap-2">
            <SubmitButton>{slot ? "Enregistrer les modifications" : "Ajouter le cours"}</SubmitButton>
            <Link href={`/emploi-du-temps?classe=${classId}`} className={buttonVariants({ variant: "outline" })}>Annuler</Link>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
