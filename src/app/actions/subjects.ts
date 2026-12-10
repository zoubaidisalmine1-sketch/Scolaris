"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdminAction } from "@/lib/guards";
import { logAudit } from "@/lib/audit";
import { fail, formToObject, zodErrors, type FormState } from "@/lib/form-state";
import { subjectSchema } from "@/lib/validations/subject";

export async function saveSubject(_prev: FormState, formData: FormData): Promise<FormState> {
  const { user, schoolId, db } = await requireAdminAction();
  const raw = formToObject(formData);
  const parsed = subjectSchema.safeParse(raw);
  if (!parsed.success) return zodErrors(parsed.error, raw);
  const d = parsed.data;

  const duplicate = await db.subject.findFirst({
    where: { name: d.name, ...(d.id ? { id: { not: d.id } } : {}) },
  });
  if (duplicate) return fail("Une matière porte déjà ce nom.", { name: ["Une matière porte déjà ce nom."] }, raw);

  if (d.teacherId && !(await db.teacher.findFirst({ where: { id: d.teacherId } }))) {
    return fail("Enseignant introuvable.", { teacherId: ["Enseignant introuvable."] }, raw);
  }

  let subjectId: number;
  if (d.id) {
    const existing = await db.subject.findFirst({ where: { id: d.id } });
    if (!existing) return fail("Matière introuvable.", undefined, raw);
    await db.subject.update({ where: { id: existing.id }, data: { name: d.name, coefficient: d.coefficient, teacherId: d.teacherId ?? null } });
    subjectId = existing.id;
    await logAudit({ db, schoolId, userId: user.id, action: "MATIERE_MODIFIEE", entity: "Subject", entityId: subjectId });
  } else {
    const created = await db.subject.create({
      data: { schoolId, name: d.name, coefficient: d.coefficient, teacherId: d.teacherId ?? null },
    });
    subjectId = created.id;
    await logAudit({ db, schoolId, userId: user.id, action: "MATIERE_CREEE", entity: "Subject", entityId: subjectId });
  }

  // L'enseignant référent enseigne forcément cette matière.
  if (d.teacherId) {
    const link = await db.teacherSubject.findFirst({ where: { teacherId: d.teacherId, subjectId } });
    if (!link) await db.teacherSubject.create({ data: { schoolId, teacherId: d.teacherId, subjectId } });
  }

  revalidatePath("/matieres");
  revalidatePath("/enseignants");
  redirect("/matieres");
}
