import { z } from "zod";
import { optId, optText, reqId } from "./common";

const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Heure invalide (format HH:MM).");

export const slotSchema = z
  .object({
    id: optId,
    classId: reqId("Classe introuvable."),
    cours: z.string().regex(/^\d+-\d+$/, "Choisissez une matière et un enseignant."), // matière-enseignant
    dayOfWeek: z.coerce.number({ invalid_type_error: "Choisissez un jour." }).int().min(1, "Choisissez un jour.").max(6, "Choisissez un jour."),
    startTime: time,
    endTime: time,
    room: optText(30),
  })
  .superRefine((s, ctx) => {
    if (s.startTime && s.endTime && s.endTime <= s.startTime) {
      ctx.addIssue({ code: "custom", path: ["endTime"], message: "L’heure de fin doit être après l’heure de début." });
    }
  });
