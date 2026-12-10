import { z } from "zod";

// Messages d'erreur Zod par défaut, en français.
z.setErrorMap((issue, ctx) => {
  switch (issue.code) {
    case z.ZodIssueCode.invalid_type:
      if (issue.received === "undefined" || issue.received === "null") return { message: "Ce champ est obligatoire." };
      return { message: "Valeur invalide." };
    case z.ZodIssueCode.too_small:
      if (issue.type === "string")
        return { message: issue.minimum === 1 ? "Ce champ est obligatoire." : `Saisissez au moins ${issue.minimum} caractères.` };
      if (issue.type === "number") return { message: `La valeur doit être supérieure ou égale à ${issue.minimum}.` };
      if (issue.type === "array") return { message: "Sélectionnez au moins un élément." };
      break;
    case z.ZodIssueCode.too_big:
      if (issue.type === "string") return { message: `Maximum ${issue.maximum} caractères.` };
      if (issue.type === "number") return { message: `La valeur doit être inférieure ou égale à ${issue.maximum}.` };
      break;
    case z.ZodIssueCode.invalid_string:
      if (issue.validation === "email") return { message: "Adresse e-mail invalide." };
      break;
    case z.ZodIssueCode.invalid_date:
      return { message: "Date invalide." };
    case z.ZodIssueCode.invalid_enum_value:
      return { message: "Valeur non autorisée." };
  }
  return { message: ctx.defaultError };
});

/** Champ vide d'un formulaire HTML => undefined. */
export const blank = (v: unknown) => (typeof v === "string" && v.trim() === "" ? undefined : v);

export const text = (max = 100) => z.string().trim().min(1).max(max);
export const optText = (max = 100) => z.preprocess(blank, z.string().trim().max(max).optional());
export const optId = z.preprocess(blank, z.coerce.number().int().positive().optional());
export const reqId = (msg: string) =>
  z.preprocess(blank, z.coerce.number({ required_error: msg, invalid_type_error: msg }).int(msg).positive(msg));
export const idList = z.preprocess(
  (v) => (Array.isArray(v) ? v : v == null ? [] : [v]),
  z.array(z.coerce.number().int().positive())
);
export const optPhone = z.preprocess(
  blank,
  z.string().trim().regex(/^[+0-9 ().-]{8,20}$/, "Numéro de téléphone invalide (8 chiffres minimum).").optional()
);
export const optDate = z.preprocess(blank, z.coerce.date().optional());
export const reqDate = z.preprocess(blank, z.coerce.date());
export const decimal = (min: number, max: number, msg: string) =>
  z.preprocess(
    (v) => (typeof v === "string" ? v.replace(",", ".") : v),
    z.coerce.number({ invalid_type_error: msg }).min(min, msg).max(max, msg)
  );
export const email = z.string().trim().toLowerCase().email();
