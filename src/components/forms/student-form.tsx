"use client";

import { useState } from "react";
import Link from "next/link";
import { useFormState } from "react-dom";
import { saveStudent } from "@/app/actions/students";
import { pick, type FormState } from "@/lib/form-state";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Field } from "./field";
import { FormBanner } from "./form-banner";
import { SubmitButton } from "./submit-button";
import { CredentialsNotice } from "./credentials-notice";

type Props = {
  classes: { id: number; name: string; capacity: number; count: number }[];
  parents: { id: number; name: string; phone: string | null }[];
  student?: {
    id: number; matricule: string; firstName: string; lastName: string; birthDate: string; gender: string;
    classId: number | null; parentId: number | null; parentPhone: string; status: string;
  };
};

export function StudentForm({ classes, parents, student }: Props) {
  const [state, action] = useFormState(saveStudent, {} as FormState);
  const { v, e } = pick(state, {
    firstName: student?.firstName, lastName: student?.lastName, birthDate: student?.birthDate,
    gender: student?.gender, classId: student?.classId ? String(student.classId) : "",
    parentId: student?.parentId ? String(student.parentId) : "", parentPhone: student?.parentPhone,
    status: student?.status ?? "ACTIF", email: "", matricule: "",
  });

  const [parentId, setParentId] = useState(v("parentId"));
  const [phone, setPhone] = useState(v("parentPhone"));

  if (state.ok && state.credentials) {
    return (
      <CredentialsNotice
        message={state.message} credentials={state.credentials} link={state.link}
        againHref="/eleves/nouveau" againLabel="Créer un autre élève"
      />
    );
  }

  return (
    <Card>
      <CardContent>
        <form action={action} className="space-y-6" noValidate>
          {student && <input type="hidden" name="id" value={student.id} />}
          <FormBanner state={state} />

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Prénom" htmlFor="firstName" error={e("firstName")}>
              <Input id="firstName" name="firstName" defaultValue={v("firstName")} autoComplete="off" />
            </Field>
            <Field label="Nom" htmlFor="lastName" error={e("lastName")}>
              <Input id="lastName" name="lastName" defaultValue={v("lastName")} autoComplete="off" />
            </Field>
            <Field label="Date de naissance" htmlFor="birthDate" error={e("birthDate")}>
              <Input id="birthDate" name="birthDate" type="date" defaultValue={v("birthDate")} />
            </Field>
            <Field label="Sexe" htmlFor="gender" error={e("gender")}>
              <Select id="gender" name="gender" defaultValue={v("gender")}>
                <option value="">Choisir…</option>
                <option value="F">Fille</option>
                <option value="M">Garçon</option>
              </Select>
            </Field>
            <Field
              label="Classe"
              htmlFor="classId"
              error={e("classId")}
              hint={student
                ? "L’affectation à une classe est possible après paiement complet d’une échéance de scolarité."
                : "Choisissez une classe pour créer une inscription en attente. Sans classe, seul le dossier de l’élève sera créé."}
            >
              <Select id="classId" name="classId" defaultValue={v("classId")}>
                <option value="">Aucune classe</option>
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>{c.name} — {c.count}/{c.capacity} élèves</option>
                ))}
              </Select>
            </Field>
            <Field label="Statut" htmlFor="status" error={e("status")}>
              <Select id="status" name="status" defaultValue={v("status")}>
                <option value="ACTIF">Actif</option>
                <option value="INACTIF">Inactif</option>
              </Select>
            </Field>
            <Field label="Parent lié" htmlFor="parentId" error={e("parentId")}>
              <Select
                id="parentId" name="parentId" value={parentId}
                onChange={(ev) => {
                  setParentId(ev.target.value);
                  setPhone(parents.find((p) => String(p.id) === ev.target.value)?.phone ?? "");
                }}
              >
                <option value="">Aucun parent</option>
                {parents.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </Select>
            </Field>
            <Field label="Téléphone du parent" htmlFor="parentPhone" error={e("parentPhone")}>
              <Input id="parentPhone" name="parentPhone" type="tel" value={phone} onChange={(ev) => setPhone(ev.target.value)} placeholder="+216 20 123 456" />
            </Field>
          </div>

          {student ? (
            <Field label="Matricule" htmlFor="matricule" hint="Le matricule ne peut pas être modifié.">
              <Input id="matricule" value={student.matricule} disabled readOnly />
            </Field>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Matricule (facultatif)" htmlFor="matricule" error={e("matricule")} hint="Laissez vide pour générer le prochain numéro.">
                <Input id="matricule" name="matricule" defaultValue={v("matricule")} autoComplete="off" />
              </Field>
              <Field label="E-mail de connexion (facultatif)" htmlFor="email" error={e("email")} hint="Laissez vide pour générer une adresse automatique.">
                <Input id="email" name="email" type="email" defaultValue={v("email")} autoComplete="off" />
              </Field>
            </div>
          )}

          <div className="flex gap-2">
            <SubmitButton>{student ? "Enregistrer les modifications" : "Créer l’élève"}</SubmitButton>
            <Link href={student ? `/eleves/${student.id}` : "/eleves"} className={buttonVariants({ variant: "outline" })}>Annuler</Link>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
