import { z } from "zod";
import { blank, optId, text } from "./common";

export const homeworkSchema = z.object({
  id: optId,
  cours: z.string().regex(/^\d+-\d+$/, "Choisissez une classe et une matière."),
  title: text(100),
  instructions: z.string().trim().min(5, "Les consignes doivent contenir au moins 5 caractères.").max(2000, "Les consignes ne peuvent pas dépasser 2000 caractères."),
  // La date ET l'heure limites sont obligatoires : pas de devoir sans échéance.
  dueDate: z.preprocess(blank, z.coerce.date({ errorMap: () => ({ message: "La date limite est obligatoire." }) })),
  dueTime: z
    .string({ required_error: "L’heure limite est obligatoire." })
    .min(1, "L’heure limite est obligatoire.")
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Heure limite invalide (format HH:MM)."),
  removeFile: z.preprocess((v) => v === "on", z.boolean()),
});
