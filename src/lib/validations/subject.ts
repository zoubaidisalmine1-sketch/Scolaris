import { z } from "zod";
import { decimal, optId, text } from "./common";

export const subjectSchema = z.object({
  id: optId,
  name: text(60),
  coefficient: decimal(0.5, 10, "Le coefficient doit être compris entre 0,5 et 10."),
  teacherId: optId,
});

export type SubjectInput = z.infer<typeof subjectSchema>;
