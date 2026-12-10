"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireTeacherAction } from "@/lib/teacher-guards";
import { studentScope } from "@/lib/student-access";
import { logAudit } from "@/lib/audit";
import { fail, formToObject, zodErrors, type FormState } from "@/lib/form-state";
import { sanctionSchema } from "@/lib/validations/sanction";

/** Saisie d'une sanction : réservée à l'enseignant, pour un élève de SES classes. */
export async function saveSanction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { user, schoolId, db, teacher } = await requireTeacherAction();
  const raw = formToObject(formData);
  const parsed = sanctionSchema.safeParse(raw);
  if (!parsed.success) return zodErrors(parsed.error, raw);
  const d = parsed.data;

  const scope = await studentScope(user, db);
  const student = scope ? await db.student.findFirst({ where: { AND: [{ id: d.studentId }, scope] } }) : null;
  if (!student) return fail("Élève introuvable dans vos classes.", { studentId: ["Élève introuvable dans vos classes."] }, raw);

  const sanction = await db.sanction.create({
    data: {
      schoolId, studentId: student.id, teacherId: teacher.id, type: d.type, reason: d.reason, date: d.date, createdBy: teacher.id,
    },
  });

  await logAudit({ db, schoolId, userId: user.id, action: "SANCTION_CREEE", entity: "Sanction", entityId: sanction.id, meta: { type: d.type } });
  revalidatePath("/sanctions");
  redirect("/sanctions");
}
