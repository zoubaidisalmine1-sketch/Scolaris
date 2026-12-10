import { z } from "zod";
import { blank, email, optDate, optId, optPhone, optText, text } from "./common";

export const studentSchema = z.object({
  id: optId,
  firstName: text(60),
  lastName: text(60),
  birthDate: optDate.refine((d) => !d || d <= new Date(), "La date de naissance ne peut pas être dans le futur."),
  gender: z.enum(["M", "F"], { errorMap: () => ({ message: "Choisissez le sexe de l’élève." }) }),
  classId: optId,
  parentId: optId,
  parentPhone: optPhone,
  status: z.enum(["ACTIF", "INACTIF"], { errorMap: () => ({ message: "Statut invalide." }) }),
  // création uniquement : identifiants de connexion de l'élève
  email: z.preprocess(blank, email.optional()),
  matricule: optText(20),
});

export type StudentInput = z.infer<typeof studentSchema>;
