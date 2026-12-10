import { z } from "zod";
import { optId, optText, reqDate, text } from "./common";

export const eventSchema = z
  .object({
    id: optId,
    title: text(100),
    type: z.enum(["VACANCES", "FERIE", "EXAMEN", "EVENEMENT"], { errorMap: () => ({ message: "Choisissez le type d’événement." }) }),
    start: reqDate,
    end: reqDate,
    classId: optId,
    description: optText(500),
  })
  .superRefine((e, ctx) => {
    if (e.end < e.start) ctx.addIssue({ code: "custom", path: ["end"], message: "La date de fin doit être après la date de début." });
  });
