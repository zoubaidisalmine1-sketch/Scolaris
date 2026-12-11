"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdminAction } from "@/lib/guards";
import { logAudit } from "@/lib/audit";
import { checkClassRoom, hasPaidTuitionInstallment } from "@/lib/school-rules";
import { currentSchoolYear } from "@/lib/school-year";
import { fail, formToObject, zodErrors, type FormState } from "@/lib/form-state";
import { enrollmentSchema } from "@/lib/validations/enrollment";

export async function saveEnrollment(_prev: FormState, formData: FormData): Promise<FormState> {
  const { user, schoolId, db } = await requireAdminAction();
  const raw = formToObject(formData);
  const parsed = enrollmentSchema.safeParse(raw);
  if (!parsed.success) return zodErrors(parsed.error, raw);
  const d = parsed.data;

  const student = await db.student.findFirst({ where: { id: d.studentId } });
  if (!student) return fail("Élève introuvable.", { studentId: ["Élève introuvable."] }, raw);
  if (student.status !== "ACTIF" && d.status !== "ANNULE") {
    const msg = "Cet élève est inactif : réactivez-le avant de l’inscrire.";
    return fail(msg, { studentId: [msg] }, raw);
  }

  const klass = await db.schoolClass.findFirst({ where: { id: d.classId } });
  if (!klass) return fail("Classe introuvable.", { classId: ["Classe introuvable."] }, raw);

  const existing = d.id ? await db.enrollment.findFirst({ where: { id: d.id } }) : null;
  if (d.id && !existing) return fail("Inscription introuvable.", undefined, raw);

  if (d.status !== "ANNULE") {
    const capacityError = await checkClassRoom(db, d.classId, d.studentId, d.schoolYear);
    if (capacityError) return fail(capacityError, { classId: [capacityError] }, raw);
  }

  if (d.status === "INSCRIT" && !(await hasPaidTuitionInstallment(db, d.studentId, d.schoolYear))) {
    const msg = "Une échéance de scolarité correspondant à un semestre doit être entièrement réglée avant de marquer l’élève comme inscrit.";
    return fail(msg, { status: [msg] }, raw);
  }

  const duplicate = await db.enrollment.findFirst({
    where: { studentId: d.studentId, schoolYear: d.schoolYear, ...(d.id ? { id: { not: d.id } } : {}) },
  });
  if (duplicate) {
    const msg = `Cet élève a déjà une inscription pour ${d.schoolYear}. Modifiez-la depuis la liste.`;
    return fail(msg, { studentId: [msg] }, raw);
  }

  const isCurrentYear = d.schoolYear === currentSchoolYear();

  const saved = await db.$transaction(async (tx) => {
    const e = existing
      ? await tx.enrollment.update({
          where: { id: existing.id },
          data: { classId: d.classId, schoolYear: d.schoolYear, enrolledAt: d.enrolledAt, status: d.status },
        })
      : await tx.enrollment.create({
          data: { schoolId, studentId: d.studentId, classId: d.classId, schoolYear: d.schoolYear, enrolledAt: d.enrolledAt, status: d.status },
        });

    // La classe actuelle de l'élève suit l'inscription de l'année en cours.
    if (isCurrentYear) {
      if (d.status === "INSCRIT") {
        await tx.student.update({ where: { id: student.id }, data: { classId: d.classId, schoolYear: d.schoolYear } });
      } else if (
        (d.status === "EN_ATTENTE" || d.status === "ANNULE") &&
        (student.classId === d.classId || student.classId === existing?.classId)
      ) {
        await tx.student.update({ where: { id: student.id }, data: { classId: null } });
      }
    }
    return e;
  });

  await logAudit({
    db, schoolId, userId: user.id,
    action: existing ? "INSCRIPTION_MODIFIEE" : "INSCRIPTION_CREEE",
    entity: "Enrollment", entityId: saved.id,
    meta: { schoolYear: d.schoolYear, status: d.status },
  });

  revalidatePath("/inscriptions");
  revalidatePath("/eleves");
  revalidatePath("/classes");
  revalidatePath("/dashboard");
  redirect("/inscriptions");
}
