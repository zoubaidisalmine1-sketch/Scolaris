import type { ScopedDb } from "./scoped-db";
import { currentSchoolYear } from "./school-year";
import { schoolYearBounds, trimesterBounds, trimesterLabel, type Trimester } from "./trimester";
import { appreciation, computeReport, rankLabel, type SubjectInfo } from "./grades";

export type BulletinData = {
  schoolName: string;
  schoolYear: string;
  trimester: string;
  trimesterLabel: string;
  student: { id: number; name: string; matricule: string; className: string };
  subjects: {
    id: number; name: string; coefficient: number; teacher: string;
    average: number | null; classAverage: number | null; appreciation: string;
  }[];
  general: number | null;
  classGeneral: number | null;
  rank: number | null;
  rankedCount: number;
  rankText: string;
  generalAppreciation: string;
  attendance: { absentJustified: number; absentUnjustified: number; late: number; lateMinutes: number };
};

/**
 * Construit le bulletin d'un élève pour un trimestre.
 * L'appelant doit avoir vérifié que l'utilisateur a le droit de voir cet élève.
 */
export async function buildBulletin(
  db: ScopedDb, schoolName: string, studentId: number, trimester: Trimester
): Promise<BulletinData | null> {
  const student = await db.student.findFirst({ where: { id: studentId }, include: { schoolClass: true } });
  if (!student || !student.classId || !student.schoolClass) return null;

  const year = currentSchoolYear();
  const [classmates, assignments] = await Promise.all([
    db.student.findMany({ where: { classId: student.classId }, select: { id: true } }),
    db.teacherAssignment.findMany({
      where: { classId: student.classId },
      include: { subject: true, teacher: { include: { user: true } } },
      orderBy: { subjectId: "asc" },
    }),
  ]);

  const subjects: (SubjectInfo & { teacher: string })[] = [];
  for (const a of assignments) {
    if (subjects.some((s) => s.id === a.subjectId)) continue;
    subjects.push({ id: a.subjectId, name: a.subject.name, coefficient: a.subject.coefficient, teacher: a.teacher.user.name });
  }

  const grades = await db.grade.findMany({
    where: {
      studentId: { in: classmates.map((c) => c.id) },
      subjectId: { in: subjects.map((s) => s.id) },
      trimester,
      date: schoolYearBounds(year),
    },
    include: { control: true },
  });

  const report = computeReport({
    studentIds: classmates.map((c) => c.id),
    subjects,
    grades: grades.map((g) => ({ studentId: g.studentId, subjectId: g.subjectId, value: g.value, weight: g.control?.coefficient ?? 1 })),
  });
  const mine = report.rows.find((r) => r.studentId === studentId);

  const records = await db.attendance.findMany({
    where: { studentId, date: trimesterBounds(trimester, year), status: { not: "PRESENT" } },
    select: { status: true, lateMinutes: true },
  });

  return {
    schoolName,
    schoolYear: year,
    trimester,
    trimesterLabel: trimesterLabel(trimester),
    student: {
      id: student.id,
      name: `${student.firstName} ${student.lastName}`,
      matricule: student.matricule,
      className: student.schoolClass.name,
    },
    subjects: subjects.map((s) => {
      const avg = mine?.subjectAvgs[s.id] ?? null;
      return {
        id: s.id, name: s.name, coefficient: s.coefficient, teacher: s.teacher,
        average: avg, classAverage: report.classSubjectAvgs[s.id] ?? null, appreciation: appreciation(avg),
      };
    }),
    general: mine?.general ?? null,
    classGeneral: report.classGeneral,
    rank: mine?.rank ?? null,
    rankedCount: report.rankedCount,
    rankText: rankLabel(mine?.rank ?? null, report.rankedCount),
    generalAppreciation: appreciation(mine?.general ?? null),
    attendance: {
      absentJustified: records.filter((r) => r.status === "ABSENT_JUSTIFIE").length,
      absentUnjustified: records.filter((r) => r.status === "ABSENT_NON_JUSTIFIE").length,
      late: records.filter((r) => r.status === "RETARD").length,
      lateMinutes: records.reduce((n, r) => n + (r.status === "RETARD" ? r.lateMinutes ?? 0 : 0), 0),
    },
  };
}
