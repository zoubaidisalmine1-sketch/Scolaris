import { AlertCircle } from "lucide-react";
import type { FormState } from "@/lib/form-state";

export function FormBanner({ state }: { state: FormState }) {
  if (!state.message || state.ok) return null;
  return (
    <div role="alert" className="flex items-start gap-2 rounded-xl bg-danger/10 px-3 py-2.5 text-sm text-danger-foreground">
      <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
      <span>{state.message}</span>
    </div>
  );
}
