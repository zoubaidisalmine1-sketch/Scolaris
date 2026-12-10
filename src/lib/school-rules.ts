import type { ScopedDb } from "./scoped-db";

/** Vérifie qu'il reste une place dans la classe. Renvoie un message d'erreur, ou null si tout va bien. */
export async function checkClassRoom(
  db: Pick<ScopedDb, "schoolClass" | "student">,
  classId: number,
  excludeStudentId?: number
): Promise<string | null> {
  const c = await db.schoolClass.findFirst({ where: { id: classId } });
  if (!c) return "Classe introuvable.";
  const n = await db.student.count({
    where: { classId, ...(excludeStudentId ? { id: { not: excludeStudentId } } : {}) },
  });
  if (n >= c.capacity) {
    return `La classe ${c.name} est complète (${n}/${c.capacity}). Augmentez sa capacité ou choisissez une autre classe.`;
  }
  return null;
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
