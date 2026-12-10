"use client";

import { useEffect, useState } from "react";
import { useFormState } from "react-dom";
import { CheckCircle2 } from "lucide-react";
import { submitHomework } from "@/app/actions/submissions";
import type { FormState } from "@/lib/form-state";
import { Input } from "@/components/ui/input";
import { FormBanner } from "@/components/forms/form-banner";
import { SubmitButton } from "@/components/forms/submit-button";

const MAX = 10 * 1024 * 1024;
const ACCEPT = ".pdf,.jpg,.jpeg,.png,.docx,.pptx,.xlsx,.zip,.txt";

/**
 * « Remettre mon travail ». Le bouton se désactive dès que la date limite passe.
 * Ce n'est qu'un confort : la Server Action re-vérifie la date limite côté serveur.
 */
export function SubmitWorkForm({
  homeworkId, deadlineIso, initiallyExpired, hasSubmission,
}: { homeworkId: number; deadlineIso: string; initiallyExpired: boolean; hasSubmission: boolean }) {
  const [state, action] = useFormState(submitHomework, {} as FormState);
  const [expired, setExpired] = useState(initiallyExpired);
  const [clientError, setClientError] = useState<string | null>(null);

  useEffect(() => {
    const check = () => setExpired(Date.now() > Date.parse(deadlineIso));
    check();
    const timer = setInterval(check, 15000);
    return () => clearInterval(timer);
  }, [deadlineIso]);

  return (
    <form action={action} className="mt-3 space-y-2 rounded-xl border bg-muted/40 p-3" noValidate>
      <input type="hidden" name="homeworkId" value={homeworkId} />
      <FormBanner state={state} />
      {state.ok && (
        <div role="status" className="flex items-start gap-2 rounded-xl bg-success/10 px-3 py-2 text-sm text-success-foreground">
          <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden />
          <span>{state.message}</span>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <Input
          name="file" type="file" accept={ACCEPT} disabled={expired} aria-label="Fichier à remettre"
          className="h-auto w-auto max-w-xs py-1.5"
          onChange={(e) => {
            const f = e.target.files?.[0];
            setClientError(f && f.size > MAX ? "Le fichier dépasse 10 Mo." : null);
          }}
        />
        <SubmitButton disabled={expired || !!clientError}>Remettre mon travail</SubmitButton>
      </div>

      {expired ? (
        <p role="alert" className="text-sm font-medium text-danger-foreground">Date limite dépassée</p>
      ) : clientError ? (
        <p role="alert" className="text-sm text-danger-foreground">{clientError}</p>
      ) : (
        <p className="text-xs text-muted-foreground">
          PDF, JPG, PNG, DOCX, PPTX, XLSX, ZIP ou TXT — 10 Mo maximum.{hasSubmission && " Un nouvel envoi remplace le fichier précédent."}
        </p>
      )}
    </form>
  );
}
