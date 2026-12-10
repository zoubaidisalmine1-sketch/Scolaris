import { z } from "zod";
import { blank, reqId } from "./common";

const entrySchema = z
  .object({
    studentId: z.number().int().positive(),
    status: z.enum(["PRESENT", "ABSENT", "RETARD"]),
    justified: z.boolean(),
    minutes: z.number().int().min(1, "La durée du retard doit être d’au moins 1 minute.").max(180, "Un retard ne peut pas dépasser 180 minutes.").nullable(),
    reason: z.string().trim().max(200, "Le motif ne peut pas dépasser 200 caractères.").nullable(),
  })
  .superRefine((e, ctx) => {
    if (e.status === "RETARD" && !e.minutes) {
      ctx.addIssue({ code: "custom", path: ["minutes"], message: "Indiquez la durée du retard en minutes." });
    }
  });

export const attendanceSchema = z.object({
  classId: reqId("Choisissez une classe."),
  subjectId: reqId("Choisissez une matière."),
  date: z.preprocess(blank, z.coerce.date()).refine((d) => d <= new Date(), "Impossible de faire l’appel pour une date future."),
  entries: z.array(entrySchema).min(1, "Aucun élève à enregistrer."),
});

export type AttendanceInput = z.infer<typeof attendanceSchema>;
