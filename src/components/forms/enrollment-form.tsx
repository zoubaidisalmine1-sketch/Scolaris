"use client";

import Link from "next/link";
import { useFormState } from "react-dom";
import { saveEnrollment } from "@/app/actions/enrollments";
import { pick, type FormState } from "@/lib/form-state";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Field } from "./field";
import { FormBanner } from "./form-banner";
import { SubmitButton } from "./submit-button";

type Props = {
  students: { id: number; label: string }[];
  classes: { id: number; name: string; capacity: number; count: number }[];
  years: string[];
  defaultYear: string;
  today: string;
  enrollment?: { id: number; studentId: number; classId: number; schoolYear: string; enrolledAt: string; status: string };
};

export function EnrollmentForm({ students, classes, years, defaultYear, today, enrollment }: Props) {
  const [state, action] = useFormState(saveEnrollment, {} as FormState);
  const { v, e } = pick(state, {
    studentId: enrollment ? String(enrollment.studentId) : "", classId: enrollment ? String(enrollment.classId) : "",
    schoolYear: enrollment?.schoolYear ?? defaultYear, enrolledAt: enrollment?.enrolledAt ?? today,
    status: enrollment?.status ?? "EN_ATTENTE",
  });

  return (
    <Card>
      <CardContent>
        <form action={action} className="space-y-6" noValidate>
          {enrollment && <input type="hidden" name="id" value={enrollment.id} />}
          <FormBanner state={state} />
          <p className="rounded-xl border border-primary/20 bg-primary/5 px-4 py-3 text-sm text-muted-foreground">
            Pour passer au statut « Inscrit », au moins une échéance de scolarité correspondant à un semestre doit être entièrement payée par l’admin dans{" "}
            <Link href="/paiements" className="font-semibold text-primary underline-offset-4 hover:underline">Paiements</Link>.
            Sans paiement, choisissez « En attente ».
          </p>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Élève" htmlFor="studentId" error={e("studentId")} className="sm:col-span-2">
              {enrollment ? (
                <>
                  <input type="hidden" name="studentId" value={enrollment.studentId} />
                  <Input value={students.find((s) => s.id === enrollment.studentId)?.label ?? ""} disabled readOnly />
                </>
              ) : (
                <Select id="studentId" name="studentId" defaultValue={v("studentId")}>
                  <option value="">Choisir un élève…</option>
                  {students.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
                </Select>
              )}
            </Field>
            <Field label="Classe" htmlFor="classId" error={e("classId")}>
              <Select id="classId" name="classId" defaultValue={v("classId")}>
                <option value="">Choisir une classe…</option>
                {classes.map((c) => <option key={c.id} value={c.id}>{c.name} — {c.count}/{c.capacity} élèves</option>)}
              </Select>
            </Field>
            <Field label="Année scolaire" htmlFor="schoolYear" error={e("schoolYear")}>
              <Select id="schoolYear" name="schoolYear" defaultValue={v("schoolYear")}>
                {years.map((y) => <option key={y} value={y}>{y}</option>)}
              </Select>
            </Field>
            <Field label="Date d’inscription" htmlFor="enrolledAt" error={e("enrolledAt")}>
              <Input id="enrolledAt" name="enrolledAt" type="date" defaultValue={v("enrolledAt")} />
            </Field>
            <Field label="Statut" htmlFor="status" error={e("status")}>
              <Select id="status" name="status" defaultValue={v("status")}>
                <option value="INSCRIT">Inscrit</option>
                <option value="EN_ATTENTE">En attente</option>
                <option value="ANNULE">Annulée</option>
              </Select>
            </Field>
          </div>

          <div className="flex gap-2">
            <SubmitButton>{enrollment ? "Enregistrer les modifications" : "Inscrire l’élève"}</SubmitButton>
            <Link href="/inscriptions" className={buttonVariants({ variant: "outline" })}>Annuler</Link>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
