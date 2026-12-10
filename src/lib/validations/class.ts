import { z } from "zod";
import { optId, optText, text } from "./common";

export const classSchema = z.object({
  id: optId,
  name: text(30),
  level: text(40),
  capacity: z.coerce
    .number({ invalid_type_error: "Saisissez un nombre valide." })
    .int("La capacité doit être un nombre entier.")
    .min(1, "La capacité doit être d’au moins 1 élève.")
    .max(100, "La capacité ne peut pas dépasser 100 élèves."),
  mainTeacherId: optId,
  room: optText(30),
});

export type ClassInput = z.infer<typeof classSchema>;
