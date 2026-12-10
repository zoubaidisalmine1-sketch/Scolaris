"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireTeacherAction } from "@/lib/teacher-guards";
import { logAudit } from "@/lib/audit";
import { trimesterOf } from "@/lib/trimester";
import { fail, formToObject, zodErrors, type FormState } from "@/lib/form-state";
import { evaluationSchema } from "@/lib/validations/evaluation";

/** Création / modification d'une évaluation (devoir, contrôle, oral, TP). Réservé à l'enseignant concerné. */
export async function saveEvaluation(_prev: FormState, formData: FormData): Promise<FormState> {
  const { user, schoolId, db, teacher } = await requireTeacherAction();
  const raw = formToObject(formData);
  const parsed = evaluationSchema.safeParse(raw);
  if (!parsed.success) return zodErrors(parsed.error, raw);
  const d = parsed.data;
  const trimester = trimesterOf(d.date);

  const tooMany = async (classId: number, excludeId?: number) =>
    (await db.control.count({
      where: { classId, type: "CONTROLE", date: d.date, ...(excludeId ? { id: { not: excludeId } } : {}) },
    })) >= 2;
  const warning = "Cette classe a déjà 2 contrôles ce jour-là. Cochez la case pour confirmer malgré tout.";

  /* ------------------------------ Modification ------------------------------ */
  if (d.id) {
    // Seul l'enseignant qui a créé l'évaluation peut la modifier.
    const control = await db.control.findFirst({ where: { id: d.id, teacherId: teacher.id } });
    if (!control) return fail("Évaluation introuvable ou créée par un autre enseignant.", undefined, raw);

    if (d.type === "CONTROLE" && !d.confirm && (await tooMany(control.classId, control.id))) {
      return fail(warning, { confirm: [warning] }, raw);
    }

    await db.$transaction(async (tx) => {
      await tx.control.update({
        where: { id: control.id },
        data: { title: d.title, type: d.type, date: d.date, durationMin: d.durationMin ?? 60, coefficient: d.coefficient, trimester },
      });
      await tx.grade.updateMany({ where: { controlId: control.id }, data: { date: d.date, trimester } });
    });

    await logAudit({ db, schoolId, userId: user.id, action: "EVALUATION_MODIFIEE", entity: "Control", entityId: control.id });
    revalidatePath("/controles");
    revalidatePath("/notes");
    redirect("/controles");
  }

  /* -------------------------------- Création -------------------------------- */
  const [classId, subjectId] = d.cours.split("-").map(Number);
  const assignment = await db.teacherAssignment.findFirst({ where: { teacherId: teacher.id, classId, subjectId } });
  if (!assignment) return fail("Vous n’enseignez pas cette matière dans cette classe.", { cours: ["Choix non autorisé."] }, raw);

  if (d.type === "CONTROLE" && !d.confirm && (await tooMany(classId))) {
    return fail(warning, { confirm: [warning] }, raw);
  }

  const control = await db.control.create({
    data: {
      schoolId, teacherId: teacher.id, classId, subjectId, title: d.title, type: d.type, date: d.date,
      durationMin: d.durationMin ?? 60, coefficient: d.coefficient, trimester,
    },
  });

  await logAudit({ db, schoolId, userId: user.id, action: "EVALUATION_CREEE", entity: "Control", entityId: control.id, meta: { type: d.type } });
  revalidatePath("/controles");
  redirect(`/notes?cours=${classId}-${subjectId}&eval=${control.id}`); // on enchaîne sur la saisie des notes
}
