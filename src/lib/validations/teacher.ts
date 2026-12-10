import { z } from "zod";
import { email, idList, optId, optPhone, text } from "./common";

export const teacherSchema = z.object({
  id: optId,
  firstName: text(60),
  lastName: text(60),
  email,
  phone: optPhone,
  subjectIds: idList.refine((a) => a.length > 0, "Sélectionnez au moins une matière."),
  classIds: idList,
});

export type TeacherInput = z.infer<typeof teacherSchema>;
