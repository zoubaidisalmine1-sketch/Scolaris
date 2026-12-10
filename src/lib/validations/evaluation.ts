import { z } from "zod";
import { blank, decimal, optId, reqDate, reqId, text } from "./common";

export const evaluationSchema = z.object({
  id: optId,
  cours: z.string().regex(/^\d+-\d+$/, "Choisissez une classe et une matière."),
  title: text(80),
  type: z.enum(["DEVOIR", "CONTROLE", "ORAL", "TP"], { errorMap: () => ({ message: "Choisissez le type d’évaluation." }) }),
  date: reqDate,
  durationMin: z.preprocess(
    blank,
    z.coerce
      .number({ invalid_type_error: "Saisissez une durée en minutes." })
      .int("La durée doit être un nombre entier.")
      .min(5, "La durée doit être comprise entre 5 et 300 minutes.")
      .max(300, "La durée doit être comprise entre 5 et 300 minutes.")
      .optional()
  ),
  coefficient: decimal(0.5, 10, "Le coefficient doit être compris entre 0,5 et 10."),
  confirm: z.preprocess((v) => v === "on" || v === "true", z.boolean()),
});

export const gradesSchema = z.object({
  controlId: reqId("Évaluation introuvable."),
  entries: z
    .array(
      z.object({
        studentId: z.number().int().positive(),
        value: z
          .number({ invalid_type_error: "Note invalide." })
          .min(0, "Une note doit être comprise entre 0 et 20.")
          .max(20, "Une note doit être comprise entre 0 et 20.")
          .nullable(),
      })
    )
    .min(1, "Aucun élève à enregistrer."),
});
