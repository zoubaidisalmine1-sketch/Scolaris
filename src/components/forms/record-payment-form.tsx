"use client";

import Link from "next/link";
import { useFormState } from "react-dom";
import { CheckCircle2 } from "lucide-react";
import { recordPayment } from "@/app/actions/payments";
import { pick, type FormState } from "@/lib/form-state";
import { METHODS } from "@/lib/payments";
import { buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Field } from "./field";
import { FormBanner } from "./form-banner";
import { SubmitButton } from "./submit-button";

export function RecordPaymentForm({ paymentId, rest, today }: { paymentId: number; rest: number; today: string }) {
  const [state, action] = useFormState(recordPayment, {} as FormState);
  const { v, e } = pick(state, { amount: String(rest).replace(".", ","), method: "ESPECES", paidAt: today });

  return (
    <form action={action} className="space-y-4" noValidate>
      <input type="hidden" name="paymentId" value={paymentId} />
      <FormBanner state={state} />
      {state.ok && (
        <div role="status" className="flex flex-wrap items-center gap-3 rounded-xl bg-success/10 px-3 py-2.5 text-sm text-success-foreground">
          <CheckCircle2 className="size-4 shrink-0" aria-hidden />
          <span>{state.message}</span>
          {state.link && <Link href={state.link.href} className={buttonVariants({ variant: "outline", size: "sm" })}>{state.link.label}</Link>}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Montant reçu (TND)" htmlFor="amount" error={e("amount")}>
          <Input id="amount" name="amount" inputMode="decimal" defaultValue={v("amount")} />
        </Field>
        <Field label="Mode de paiement" htmlFor="method" error={e("method")}>
          <Select id="method" name="method" defaultValue={v("method")}>
            {Object.entries(METHODS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </Select>
        </Field>
        <Field label="Date du paiement" htmlFor="paidAt" error={e("paidAt")}>
          <Input id="paidAt" name="paidAt" type="date" max={today} defaultValue={v("paidAt")} />
        </Field>
      </div>
      <SubmitButton>Enregistrer le paiement</SubmitButton>
    </form>
  );
}
