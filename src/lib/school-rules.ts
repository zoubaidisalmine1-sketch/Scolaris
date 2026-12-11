import type { ScopedDb } from "./scoped-db";
import { remaining } from "./payments";

/** Vérifie qu'il reste une place dans la classe. Renvoie un message d'erreur, ou null si tout va bien. */
export async function checkClassRoom(
  db: Pick<ScopedDb, "schoolClass" | "student" | "enrollment">,
  classId: number,
  excludeStudentId: number | undefined,
  schoolYear: string
): Promise<string | null> {
  const c = await db.schoolClass.findFirst({ where: { id: classId } });
  if (!c) return "Classe introuvable.";
  const [students, pendingEnrollments] = await Promise.all([
    db.student.count({
      where: {
        classId,
        ...(excludeStudentId ? { id: { not: excludeStudentId } } : {}),
        NOT: { enrollments: { some: { schoolYear, status: "EN_ATTENTE" } } },
      },
    }),
    db.enrollment.count({
      where: {
        classId,
        schoolYear,
        status: "EN_ATTENTE",
        ...(excludeStudentId ? { studentId: { not: excludeStudentId } } : {}),
      },
    }),
  ]);
  const occupied = students + pendingEnrollments;
  if (occupied >= c.capacity) {
    return `La classe ${c.name} est complète (${occupied}/${c.capacity}). Augmentez sa capacité ou choisissez une autre classe.`;
  }
  return null;
}

export async function hasPaidTuitionInstallment(
  db: Pick<ScopedDb, "payment">,
  studentId: number,
  schoolYear: string
) {
  const [startYear, endYear] = schoolYear.split("-").map(Number);
  // Les paiements n'ont pas d'année scolaire propre ; la période est rattachée par date (août à août).
  const installments = await db.payment.findMany({
    where: {
      studentId,
      type: { in: ["SCOLARITE", "SCOLARITE_S1", "SCOLARITE_S2"] },
      dueDate: {
        gte: new Date(Date.UTC(startYear, 7, 1)),
        lt: new Date(Date.UTC(endYear, 7, 1)),
      },
    },
    select: { amount: true, paidAmount: true },
  });
  return installments.some((installment) => remaining(installment) === 0);
}

/** Garde l'inscription de l'année en cours alignée sur la classe actuelle de l'élève. */
export async function syncCurrentEnrollment(
  db: Pick<ScopedDb, "enrollment">,
  schoolId: number,
  studentId: number,
  classId: number | null,
  year: string
) {
  const current = await db.enrollment.findFirst({ where: { studentId, schoolYear: year } });
  if (classId) {
    if (current) {
      await db.enrollment.update({ where: { id: current.id }, data: { classId, status: "INSCRIT" } });
    } else {
      await db.enrollment.create({
        data: { schoolId, studentId, classId, schoolYear: year, enrolledAt: new Date(), status: "INSCRIT" },
      });
    }
  } else if (current && current.status === "INSCRIT") {
    await db.enrollment.update({ where: { id: current.id }, data: { status: "ANNULE" } });
  }
}

/** Prochain matricule en continuant la numérotation existante (A-0031, A-0032…). */
export async function nextMatricule(db: Pick<ScopedDb, "student">) {
  const rows = await db.student.findMany({ select: { matricule: true } });
  let prefix = "E-";
  let width = 4;
  let max = 0;
  for (const { matricule } of rows) {
    const m = /^(.*?)(\d+)$/.exec(matricule);
    if (m && parseInt(m[2], 10) >= max) {
      max = parseInt(m[2], 10);
      prefix = m[1];
      width = m[2].length;
    }
  }
  return `${prefix}${String(max + 1).padStart(width, "0")}`;
}
