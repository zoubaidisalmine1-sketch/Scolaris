import type { ScopedDb } from "./scoped-db";
import { buildBulletin } from "./bulletin";
import { computeReport, type SubjectInfo } from "./grades";
import { homeworkStatus } from "./homework";
import { currentSchoolYear } from "./school-year";
import { teacherClassIds } from "./teacher-access";
import { parseTrimester, schoolYearBounds, trimesterBounds, trimesterLabel } from "./trimester";

/* ============================ Élève / Parent ============================ */

/**
 * Données du tableau de bord d'UN élève.
 * L'appelant doit avoir choisi studentId parmi les élèves autorisés (périmètre studentScope) ;
 * scopedDb applique en plus le filtre d'école.
 */
export async function loadStudentDashboard(db: ScopedDb, schoolName: string, studentId: number) {
  const trimester = parseTrimester();
  const year = currentSchoolYear();

  const student = await db.student.findFirst({ where: { id: studentId }, include: { schoolClass: true } });
  if (!student) return null;

  const bulletin = student.classId ? await buildBulletin(db, schoolName, studentId, trimester) : null;

  const [lastGrades, absenceRecords, homeworks] = await Promise.all([
    db.grade.findMany({
      where: { studentId }, orderBy: [{ date: "desc" }, { id: "desc" }], take: 5, include: { subject: true, control: true },
    }),
    db.attendance.findMany({
      where: { studentId, date: trimesterBounds(trimester, year), status: { not: "PRESENT" } },
      orderBy: [{ date: "desc" }, { id: "desc" }], include: { subject: true },
    }),
    student.classId
      ? db.homework.findMany({ where: { classId: student.classId }, orderBy: { dueDate: "desc" }, take: 60, include: { subject: true } })
      : Promise.resolve([]),
  ]);

  const done = homeworks.length
    ? await db.homeworkCompletion.findMany({ where: { studentId, homeworkId: { in: homeworks.map((h) => h.id) } } })
    : [];
  const submitted = homeworks.length
    ? await db.homeworkSubmission.findMany({ where: { studentId, homeworkId: { in: homeworks.map((h) => h.id) } }, select: { homeworkId: true } })
    : [];
  const doneIds = new Set([...done.map((d) => d.homeworkId), ...submitted.map((s) => s.homeworkId)]);
  const todo = homeworks
    .map((h) => ({ h, status: homeworkStatus(h.dueDate, doneIds.has(h.id), h.dueTime) }))
    .filter((x) => x.status !== "FAIT")
    .sort((a, b) => +a.h.dueDate - +b.h.dueDate);

  return {
    student: { id: student.id, name: `${student.firstName} ${student.lastName}`, firstName: student.firstName, className: student.schoolClass?.name ?? null },
    trimester,
    trimesterLabel: trimesterLabel(trimester),
    schoolYear: year,
    bulletin,
    lastGrades: lastGrades.map((g) => ({
      id: g.id, subject: g.subject.name, title: g.control?.title ?? "Évaluation", value: g.value, date: g.date,
    })),
    todo: todo.slice(0, 5).map((x) => ({
      id: x.h.id, title: x.h.title, subject: x.h.subject.name, dueDate: x.h.dueDate, late: x.status === "EN_RETARD",
    })),
    todoCount: todo.length,
    lateCount: todo.filter((x) => x.status === "EN_RETARD").length,
    absences: {
      justified: absenceRecords.filter((a) => a.status === "ABSENT_JUSTIFIE").length,
      unjustified: absenceRecords.filter((a) => a.status === "ABSENT_NON_JUSTIFIE").length,
      late: absenceRecords.filter((a) => a.status === "RETARD").length,
      lateMinutes: absenceRecords.reduce((n, a) => n + (a.status === "RETARD" ? a.lateMinutes ?? 0 : 0), 0),
      recent: absenceRecords.slice(0, 5).map((a) => ({
        id: a.id, date: a.date, status: a.status, subject: a.subject?.name ?? "—", minutes: a.lateMinutes, reason: a.reason,
      })),
    },
  };
}

export type StudentDashboardData = NonNullable<Awaited<ReturnType<typeof loadStudentDashboard>>>;

/* ================================ Enseignant ================================ */

/**
 * Données du tableau de bord d'un enseignant : uniquement SES classes (où il enseigne ou dont il est
 * l'enseignant principal), SES notes (teacherId = lui), SES appels et SES devoirs.
 */
export async function loadTeacherDashboard(db: ScopedDb, teacherId: number) {
  const today = new Date().toISOString().slice(0, 10);
  const todayDate = new Date(`${today}T00:00:00.000Z`);
  const dow = todayDate.getUTCDay() === 0 ? 7 : todayDate.getUTCDay(); // 1 = lundi … 7 = dimanche
  const trimester = parseTrimester();
  const year = currentSchoolYear();

  const classIds = await teacherClassIds(db, teacherId);

  const [classes, students, assignments, myGrades, absencesToday, attendedToday, homeworks] = await Promise.all([
    db.schoolClass.findMany({ where: { id: { in: classIds } }, orderBy: { name: "asc" } }),
    db.student.findMany({ where: { classId: { in: classIds }, status: "ACTIF" }, select: { id: true, classId: true } }),
    db.teacherAssignment.findMany({ where: { teacherId }, include: { subject: true } }),
    db.grade.findMany({ where: { teacherId, trimester, date: schoolYearBounds(year) }, include: { control: true } }),
    db.attendance.findMany({
      where: { teacherId, date: todayDate, status: { not: "PRESENT" } },
      include: { student: true, schoolClass: true, subject: true }, orderBy: { id: "asc" },
    }),
    db.attendance.findMany({ where: { teacherId, date: todayDate }, select: { classId: true, subjectId: true } }),
    db.homework.findMany({
      where: { teacherId, dueDate: { gte: new Date(+todayDate - 14 * 86400000), lte: todayDate } },
      include: { schoolClass: true, subject: true }, orderBy: { dueDate: "desc" },
    }),
  ]);
  const slots =
    dow <= 6
      ? await db.schedule.findMany({ where: { teacherId, dayOfWeek: dow }, include: { schoolClass: true, subject: true }, orderBy: { startTime: "asc" } })
      : [];

  const sizeByClass = new Map<number, number>();
  for (const s of students) if (s.classId) sizeByClass.set(s.classId, (sizeByClass.get(s.classId) ?? 0) + 1);

  // Moyenne de chaque classe, uniquement sur MES matières et MES notes.
  const classAverages = classes.map((c) => {
    const mine = assignments.filter((a) => a.classId === c.id);
    const subjects: SubjectInfo[] = [];
    for (const a of mine) {
      if (!subjects.some((s) => s.id === a.subjectId)) subjects.push({ id: a.subjectId, name: a.subject.name, coefficient: a.subject.coefficient });
    }
    const ids = students.filter((s) => s.classId === c.id).map((s) => s.id);
    const idSet = new Set(ids);
    const report = computeReport({
      studentIds: ids, subjects,
      grades: myGrades
        .filter((g) => idSet.has(g.studentId))
        .map((g) => ({ studentId: g.studentId, subjectId: g.subjectId, value: g.value, weight: g.control?.coefficient ?? 1 })),
    });
    return {
      id: c.id, name: c.name, students: ids.length, teaches: mine.length > 0,
      subjects: subjects.map((s) => s.name).join(", "), average: report.classGeneral, graded: report.rankedCount,
    };
  });
  const withAvg = classAverages.filter((c) => c.average != null);
  const overall = withAvg.length ? Math.round((withAvg.reduce((n, c) => n + c.average!, 0) / withAvg.length) * 100) / 100 : null;

  const attended = new Set(attendedToday.map((a) => `${a.classId}-${a.subjectId}`));

  return {
    today,
    trimesterLabel: trimesterLabel(trimester),
    studentCount: students.length,
    classCount: classes.length,
    overallAverage: overall,
    classAverages,
    absencesToday: absencesToday.map((a) => ({
      id: a.id, student: `${a.student.lastName} ${a.student.firstName}`, className: a.schoolClass?.name ?? "—",
      subject: a.subject?.name ?? "—", status: a.status, minutes: a.lateMinutes,
    })),
    absentCount: absencesToday.filter((a) => a.status !== "RETARD").length,
    lateCount: absencesToday.filter((a) => a.status === "RETARD").length,
    courses: slots.map((s) => ({
      id: s.id, start: s.startTime, end: s.endTime, className: s.schoolClass.name, subject: s.subject.name,
      classId: s.classId, subjectId: s.subjectId, done: attended.has(`${s.classId}-${s.subjectId}`),
    })),
    toCorrect: homeworks.map((h) => ({
      id: h.id, title: h.title, className: h.schoolClass.name, subject: h.subject.name, dueDate: h.dueDate,
      classSize: sizeByClass.get(h.classId) ?? 0,
    })),
  };
}
