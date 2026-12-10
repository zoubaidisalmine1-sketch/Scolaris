import type { ZodError } from "zod";

export type FormState = {
  ok?: boolean;
  message?: string;
  errors?: Record<string, string[] | undefined>;
  /** Valeurs soumises, renvoyées pour ne rien perdre en cas d'erreur. */
  values?: Record<string, string | string[]>;
  credentials?: { email: string; password: string };
  link?: { href: string; label: string };
};

export function formToObject(fd: FormData, listKeys: string[] = []) {
  const o: Record<string, unknown> = {};
  for (const key of Array.from(new Set(Array.from(fd.keys())))) {
    o[key] = listKeys.includes(key) ? fd.getAll(key) : fd.get(key);
  }
  return o;
}

function toValues(raw: Record<string, unknown>) {
  const out: Record<string, string | string[]> = {};
  for (const [k, v] of Object.entries(raw)) {
    out[k] = Array.isArray(v) ? v.map((x) => (typeof x === "string" ? x : "")) : typeof v === "string" ? v : "";
  }
  return out;
}

export function zodErrors(err: ZodError, raw: Record<string, unknown>): FormState {
  return {
    ok: false,
    message: "Veuillez corriger les champs signalés.",
    errors: err.flatten().fieldErrors,
    values: toValues(raw),
  };
}

export function fail(message: string, errors?: Record<string, string[]>, raw?: Record<string, unknown>): FormState {
  return { ok: false, message, errors, values: raw ? toValues(raw) : undefined };
}

/** Lecture des valeurs d'un formulaire : valeurs soumises > valeurs par défaut. */
export function pick(state: FormState, defaults: Record<string, string | string[] | undefined>) {
  const read = (k: string) => state.values?.[k] ?? defaults[k];
  return {
    v: (k: string): string => {
      const x = read(k);
      return Array.isArray(x) ? x[0] ?? "" : x ?? "";
    },
    l: (k: string): string[] => {
      const x = read(k);
      return Array.isArray(x) ? x : x ? [x] : [];
    },
    e: (k: string): string | undefined => state.errors?.[k]?.[0],
  };
}
