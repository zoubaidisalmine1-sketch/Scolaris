import { z } from "zod";
import { optId, reqDate, reqId } from "./common";

export const enrollmentSchema = z.object({
  id: optId,
  studentId: reqId("Sélectionnez un élève."),
  classId: reqId("Sélectionnez une classe."),
  schoolYear: z
    .string()
    .regex(/^\d{4}-\d{4}$/, "Année scolaire invalide (exemple : 2026-2027).")
    .refine((v) => Number(v.slice(5)) === Number(v.slice(0, 4)) + 1, "Les deux années doivent se suivre (exemple : 2026-2027)."),
  enrolledAt: reqDate,
  status: z.enum(["INSCRIT", "EN_ATTENTE", "ANNULE"], { errorMap: () => ({ message: "Statut invalide." }) }),
});

export type EnrollmentInput = z.infer<typeof enrollmentSchema>;
