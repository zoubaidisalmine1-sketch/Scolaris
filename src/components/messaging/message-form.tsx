"use client";

import { useFormState } from "react-dom";
import { sendDirectMessage } from "@/app/actions/messaging";
import { pick, type FormState } from "@/lib/form-state";
import { ROLE_LABELS } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { Field } from "@/components/forms/field";
import { FormBanner } from "@/components/forms/form-banner";
import { SubmitButton } from "@/components/forms/submit-button";
import Link from "next/link";

type Contact = { id: number; name: string; role: string };

export function MessageForm({ conversationId, contacts }: { conversationId?: number; contacts?: Contact[] }) {
  const [state, action] = useFormState(sendDirectMessage, {} as FormState);
  const { v, e } = pick(state, { recipientId: "", body: "" });

  return (
    <form action={action} className="space-y-4">
      <FormBanner state={state} />
      {conversationId ? (
        <input type="hidden" name="conversationId" value={conversationId} />
      ) : (
        <Field label="Destinataire" htmlFor="recipientId" error={e("recipientId")}>
          <Select id="recipientId" name="recipientId" defaultValue={v("recipientId")} required>
            <option value="">Choisir une personne…</option>
            {(contacts ?? []).map((contact) => (
              <option key={contact.id} value={contact.id}>
                {contact.name} — {ROLE_LABELS[contact.role] ?? contact.role}
              </option>
            ))}
          </Select>
        </Field>
      )}
      <Field label="Message" htmlFor="body" error={e("body")}>
        <textarea
          id="body"
          name="body"
          rows={4}
          maxLength={2000}
          defaultValue={v("body")}
          className="flex w-full rounded-xl border border-input bg-card px-3 py-2 text-sm placeholder:text-muted-foreground focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/25"
        />
      </Field>
      <div className="flex gap-2">
        <SubmitButton>Envoyer</SubmitButton>
        <Link href="/messagerie" className={buttonVariants({ variant: "outline" })}>Annuler</Link>
      </div>
    </form>
  );
}
