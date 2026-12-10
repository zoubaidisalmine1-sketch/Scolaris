"use server";

import { revalidatePath } from "next/cache";
import { requireTeacherAction } from "@/lib/teacher-guards";
import { logAudit } from "@/lib/audit";
import { notify, type NotificationInput } from "@/lib/notify";
import { formatDate } from "@/lib/format";
import { fail, formToObject, type FormState } from "@/lib/form-state";
import { attendanceSchema } from "@/lib/validations/attendance";

type FinalStatus = "PRESENT" | "ABSENT_JUSTIFIE" | "ABSENT_NON_JUSTIFIE" | "RETARD";

/**
 * Appel d'une classe pour une matière et une date.
 * SEUL l'enseignant concerné peut le faire (matière + classe qui lui sont affectées).
 */
export async function saveAttendance(_prev: FormState, formData: FormData): Promise<FormState> {
  const { user, schoolId, db, teacher } = await requireTeacherAction(); // schoolId : session uniquement
  const raw = formToObject(formData);

  let entries: unknown;
  try {
    entries = JSON.parse(String(raw.payload ?? "[]"));
  } catch {
    return fail("Les données de l’appel sont illisibles. Rechargez la page et recommencez.");
  }

  const parsed = attendanceSchema.safeParse({ classId: raw.classId, subjectId: raw.subjectId, date: raw.date, entries });
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    return fail(first?.message ?? "Appel invalide.");
  }
  const d = parsed.data;

  // 1. L'enseignant doit enseigner cette matière dans cette classe.
  const assignment = await db.teacherAssignment.findFirst({
    where: { teacherId: teacher.id, classId: d.classId, subjectId: d.subjectId },
    include: { subject: true },
  });
  if (!assignment) return fail("Vous n’enseignez pas cette matière dans cette classe.");

  // 2. Les élèves doivent appartenir à cette classe (et à l'école de la session).
  const students = await db.student.findMany({
    where: { classId: d.classId, status: "ACTIF" },
    select: { id: true, firstName: true, lastName: true, parent: { select: { userId: true } } },
  });
  const byId = new Map(students.map((s) => [s.id, s]));
  const seen = new Set<number>();
  for (const e of d.entries) {
    if (!byId.has(e.studentId)) return fail("Un élève sélectionné n’appartient pas à cette classe.");
    if (seen.has(e.studentId)) return fail("Un élève apparaît deux fois dans l’appel.");
    seen.add(e.studentId);
  }

  // 3. Un appel déjà saisi par un autre enseignant ne peut pas être modifié.
  const existing = await db.attendance.findMany({
    where: { classId: d.classId, subjectId: d.subjectId, date: d.date, studentId: { in: Array.from(seen) } },
  });
  if (existing.some((a) => a.teacherId !== teacher.id)) {
    return fail("Cet appel a déjà été saisi par un autre enseignant : vous ne pouvez pas le modifier.");
  }
  const existingByStudent = new Map(existing.map((a) => [a.studentId, a]));

  const toFinal = (e: (typeof d.entries)[number]): FinalStatus =>
    e.status === "ABSENT" ? (e.justified ? "ABSENT_JUSTIFIE" : "ABSENT_NON_JUSTIFIE") : e.status;

  const notifications: NotificationInput[] = [];
  const counts = { present: 0, absent: 0, retard: 0 };

  await db.$transaction(async (tx) => {
    for (const e of d.entries) {
      const status = toFinal(e);
      const reason = status === "PRESENT" ? null : e.reason;
      const lateMinutes = status === "RETARD" ? e.minutes : null;
      const before = existingByStudent.get(e.studentId);

      if (before) {
        await tx.attendance.update({ where: { id: before.id }, data: { status, reason, lateMinutes } });
      } else {
        await tx.attendance.create({
          data: {
            schoolId, studentId: e.studentId, teacherId: teacher.id, classId: d.classId, subjectId: d.subjectId,
            date: d.date, status, reason, lateMinutes, createdBy: teacher.id,
          },
        });
      }

      if (status === "PRESENT") counts.present++;
      else if (status === "RETARD") counts.retard++;
      else counts.absent++;

      // Notification au parent, uniquement quand la situation est nouvelle (pas de doublon à chaque réenregistrement).
      const changed = !before || before.status !== status;
      const parentUserId = byId.get(e.studentId)?.parent?.userId;
      if (changed && parentUserId && status !== "PRESENT") {
        const s = byId.get(e.studentId)!;
        const when = formatDate(d.date);
        const subject = assignment.subject.name;
        if (status === "RETARD") {
          notifications.push({
            userId: parentUserId, type: "RETARD", link: "/retards",
            title: `Retard de ${s.firstName}`,
            message: `${s.firstName} ${s.lastName} est arrivé(e) en retard de ${e.minutes} min le ${when} (${subject}).`,
          });
        } else {
          notifications.push({
            userId: parentUserId, type: "ABSENCE", link: "/absences",
            title: `Absence de ${s.firstName}`,
            message: `${s.firstName} ${s.lastName} était absent(e) le ${when} (${subject}) — ${status === "ABSENT_JUSTIFIE" ? "absence justifiée" : "absence non justifiée"}.`,
          });
        }
      }
    }
    await notify(tx, schoolId, notifications);
  });

  await logAudit({
    db, schoolId, userId: user.id, action: existing.length ? "APPEL_MODIFIE" : "APPEL_ENREGISTRE", entity: "Attendance",
    meta: { classId: d.classId, subjectId: d.subjectId, date: d.date.toISOString().slice(0, 10), ...counts },
  });

  revalidatePath("/absences");
  revalidatePath("/retards");
  revalidatePath("/notifications");

  return {
    ok: true,
    message: `Appel enregistré : ${counts.present} présent(s), ${counts.absent} absent(s), ${counts.retard} retard(s).${
      notifications.length ? ` ${notifications.length} parent(s) prévenu(s).` : ""
    }`,
  };
}
