import { z } from "zod";
import { reqDate, reqId } from "./common";

export const sanctionSchema = z.object({
  studentId: reqId("Sélectionnez un élève."),
  type: z.enum(["AVERTISSEMENT", "RETENUE", "EXCLUSION"], { errorMap: () => ({ message: "Choisissez le type de sanction." }) }),
  reason: z.string().trim().min(5, "Le motif doit contenir au moins 5 caractères.").max(500, "Le motif ne peut pas dépasser 500 caractères."),
  date: reqDate.refine((d) => d <= new Date(), "La date ne peut pas être dans le futur."),
});

export type SanctionInput = z.infer<typeof sanctionSchema>;
