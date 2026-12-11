import { z } from "zod";
import { text } from "./common";

export const announcementSchema = z.object({
  title: text(120),
  content: z.string().trim().min(5, "Le message doit contenir au moins 5 caractères.").max(2000, "Le message ne peut pas dépasser 2000 caractères."),
  target: z.string().regex(/^(ECOLE|CLASSE-\d+)$/, "Choisissez les destinataires."),
  audience: z.enum(["TOUS", "ELEVES", "PARENTS", "ENSEIGNANTS", "ADMINISTRATION"], {
    errorMap: () => ({ message: "Choisissez qui recevra l’annonce." }),
  }),
});
