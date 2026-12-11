"use client";

import Link from "next/link";
import { useFormState } from "react-dom";
import { saveAnnouncement } from "@/app/actions/announcements";
import { pick, type FormState } from "@/lib/form-state";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Field } from "./field";
import { FormBanner } from "./form-banner";
import { SubmitButton } from "./submit-button";

export function AnnouncementForm({
  targets,
  audiences,
}: {
  targets: { value: string; label: string }[];
  audiences: { value: string; label: string }[];
}) {
  const [state, action] = useFormState(saveAnnouncement, {} as FormState);
  const { v, e } = pick(state, { title: "", content: "", target: "", audience: "TOUS" });

  return (
    <Card>
      <CardContent>
        <form action={action} className="space-y-6" noValidate>
          <FormBanner state={state} />

          <div className="grid gap-4">
            <Field label="Portée" htmlFor="target" error={e("target")}>
              <Select id="target" name="target" defaultValue={v("target")}>
                <option value="">Choisir…</option>
                {targets.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
              </Select>
            </Field>
            <Field
              label="Qui reçoit l’annonce ?"
              htmlFor="audience"
              error={e("audience")}
              hint="Pour une classe, « Tous » inclut les élèves et leurs parents. Pour toute l’école, il inclut tous les comptes de l’établissement."
            >
              <Select id="audience" name="audience" defaultValue={v("audience")}>
                {audiences.map((a) => <option key={a.value} value={a.value}>{a.label}</option>)}
              </Select>
            </Field>
            <Field label="Titre" htmlFor="title" error={e("title")}>
              <Input id="title" name="title" maxLength={120} defaultValue={v("title")} autoComplete="off" />
            </Field>
            <Field label="Message" htmlFor="content" error={e("content")}>
              <textarea
                id="content" name="content" rows={6} maxLength={2000} defaultValue={v("content")}
                className="flex w-full rounded-xl border border-input bg-card px-3 py-2 text-sm placeholder:text-muted-foreground focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/25"
              />
            </Field>
          </div>

          <div className="flex gap-2">
            <SubmitButton>Publier l’annonce</SubmitButton>
            <Link href="/annonces" className={buttonVariants({ variant: "outline" })}>Annuler</Link>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
