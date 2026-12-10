"use server";

import { revalidatePath } from "next/cache";
import { requireTeacherAction } from "@/lib/teacher-guards";
import { logAudit } from "@/lib/audit";
import { notify, type NotificationInput } from "@/lib/notify";
import { fmtNote } from "@/lib/grades";
import { fail, formToObject, type FormState } from "@/lib/form-state";
import { gradesSchema } from "@/lib/validations/evaluation";

/**
 * Saisie des notes d'une évaluation.
 * SEUL l'enseignant qui a créé l'évaluation peut saisir / modifier ses notes :
 * il ne peut jamais modifier les notes d'un autre enseignant.
 */
export async function saveGrades(_prev: FormState, formData: FormData): Promise<FormState> {
  const { user, schoolId, db, teacher } = await requireTeacherAction(); // schoolId : session uniquement
  const raw = formToObject(formData);

  let entries: unknown;
  try {
    entries = JSON.parse(String(raw.payload ?? "[]"));
  } catch {
    return fail("Les données de saisie sont illisibles. Rechargez la page et recommencez.");
  }
  const parsed = gradesSchema.safeParse({ controlId: raw.controlId, entries });
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Saisie invalide.");
  const d = parsed.data;

  const control = await db.control.findFirst({ where: { id: d.controlId }, include: { subject: true } });
  if (!control) return fail("Évaluation introuvable.");
  if (control.teacherId !== teacher.id) {
    return fail("Vous ne pouvez saisir que les notes de vos propres évaluations.");
  }
  const assignment = await db.teacherAssignment.findFirst({
    where: { teacherId: teacher.id, classId: control.classId, subjectId: control.subjectId },
  });
  if (!assignment) return fail("Vous n’enseignez plus cette matière dans cette classe.");
  if (control.date > new Date()) return fail("Cette évaluation n’a pas encore eu lieu : impossible de saisir des notes.");

  const students = await db.student.findMany({
    where: { classId: control.classId, status: "ACTIF" },
    select: { id: true, firstName: true, lastName: true, parent: { select: { userId: true } } },
  });
  const byId = new Map(students.map((s) => [s.id, s]));
  const seen = new Set<number>();
  for (const e of d.entries) {
    if (!byId.has(e.studentId)) return fail("Un élève sélectionné n’appartient pas à cette classe.");
    if (seen.has(e.studentId)) return fail("Un élève apparaît deux fois dans la saisie.");
    seen.add(e.studentId);
  }

  const existing = await db.grade.findMany({ where: { controlId: control.id } });
  const before = new Map(existing.map((g) => [g.studentId, g]));
  const counts = { created: 0, updated: 0, deleted: 0 };
  const notifications: NotificationInput[] = [];

  await db.$transaction(async (tx) => {
    for (const e of d.entries) {
      const value = e.value == null ? null : Math.round(e.value * 100) / 100;
      const prev = before.get(e.studentId);

      if (value == null) {
        if (prev) { await tx.grade.delete({ where: { id: prev.id } }); counts.deleted++; }
        continue;
      }
      if (prev) {
        if (prev.value !== value) {
          await tx.grade.update({ where: { id: prev.id }, data: { value, updatedBy: teacher.id, updatedAt: new Date() } });
          counts.updated++;
        }
        continue;
      }
      await tx.grade.create({
        data: {
          schoolId, studentId: e.studentId, subjectId: control.subjectId, teacherId: teacher.id, controlId: control.id,
          value, trimester: control.trimester, date: control.date, createdBy: teacher.id,
        },
      });
      counts.created++;

      const s = byId.get(e.studentId)!;
      if (s.parent?.userId) {
        notifications.push({
          userId: s.parent.userId, type: "NOTE", link: "/notes",
          title: `Nouvelle note pour ${s.firstName}`,
          message: `${s.firstName} ${s.lastName} a obtenu ${fmtNote(value)}/20 en ${control.subject.name} (${control.title}).`,
        });
      }
    }
    await notify(tx, schoolId, notifications);
  });

  await logAudit({
    db, schoolId, userId: user.id, action: "NOTES_SAISIES", entity: "Control", entityId: control.id, meta: counts,
  });
  revalidatePath("/notes");
  revalidatePath("/controles");
  revalidatePath("/bulletins");

  return {
    ok: true,
    message: `Notes enregistrées : ${counts.created} ajoutée(s), ${counts.updated} modifiée(s), ${counts.deleted} supprimée(s).${
      notifications.length ? ` ${notifications.length} parent(s) prévenu(s).` : ""
    }`,
  };
}
