import type { Prisma } from "@prisma/client";
import type { ScopedDb } from "./scoped-db";
import { studentScope } from "./student-access";
import { teacherClassIds } from "./teacher-access";
import { EVAL_TYPES } from "./grades";

export type CalKind = "VACANCES" | "FERIE" | "EXAMEN" | "EVENEMENT" | "DEVOIR" | "EVALUATION";

export const KIND_LABEL: Record<CalKind, string> = {
  VACANCES: "Vacances",
  FERIE: "Jour férié",
  EXAMEN: "Examen",
  EVENEMENT: "Événement",
  DEVOIR: "Devoir à rendre",
  EVALUATION: "Évaluation",
};

/** Classes Tailwind (tons du design actuel) par type d'élément. */
export const KIND_STYLE: Record<CalKind, string> = {
  VACANCES: "bg-success/15 text-success-foreground",
  FERIE: "bg-warning/15 text-warning-foreground",
  EXAMEN: "bg-danger/10 text-danger-foreground",
  EVENEMENT: "bg-primary/10 text-primary",
  DEVOIR: "bg-muted text-foreground",
  EVALUATION: "bg-primary/10 text-primary",
};

export type CalItem = {
  key: string;
  kind: CalKind;
  title: string;
  start: string; // yyyy-mm-dd
  end: string;
  detail?: string;
  eventId?: number; // présent seulement pour les événements modifiables
};

type SessionUser = { id: string; role: string; schoolId: number | null };
const day = (d: Date) => d.toISOString().slice(0, 10);

/**
 * Éléments du calendrier visibles par l'utilisateur sur une période :
 *  - événements de l'école (vacances, fériés, examens, événements), généraux ou propres à une classe
 *  - devoirs à rendre et évaluations (créés par les enseignants)
 * Admin : tout l'école (filtrable par classe) · Enseignant : ses classes / ses saisies · Parent, Élève : leur classe.
 */
export async function loadCalendar(
  user: SessionUser, db: ScopedDb, from: Date, to: Date, classFilter?: number
): Promise<CalItem[]> {
  let classIds: number[] | null = null; // null = toutes les classes
  let teacherId: number | null = null;

  if (user.role === "TEACHER") {
    const teacher = await db.teacher.findFirst({ where: { userId: Number(user.id) } });
    teacherId = teacher?.id ?? -1;
    classIds = teacher ? await teacherClassIds(db, teacher.id) : [];
  } else if (user.role === "PARENT" || user.role === "STUDENT") {
    const scope = await studentScope(user, db);
    const kids = scope ? await db.student.findMany({ where: scope, select: { classId: true } }) : [];
    classIds = Array.from(new Set(kids.flatMap((k) => (k.classId ? [k.classId] : []))));
  } else if (classFilter) {
    classIds = [classFilter];
  }

  const eventWhere: Prisma.CalendarEventWhereInput = {
    start: { lte: to },
    end: { gte: from },
    ...(classIds ? { OR: [{ classId: null }, { classId: { in: classIds } }] } : {}),
  };
  const classWhere = classIds ? { classId: { in: classIds } } : {};

  const [events, homeworks, controls] = await Promise.all([
    db.calendarEvent.findMany({ where: eventWhere, include: { schoolClass: true } }),
    db.homework.findMany({
      where: { dueDate: { gte: from, lte: to }, ...classWhere, ...(teacherId != null ? { teacherId } : {}) },
      include: { subject: true, schoolClass: true },
    }),
    db.control.findMany({
      where: { date: { gte: from, lte: to }, ...classWhere, ...(teacherId != null ? { teacherId } : {}) },
      include: { subject: true, schoolClass: true },
    }),
  ]);

  const items: CalItem[] = [
    ...events.map((e): CalItem => ({
      key: `e${e.id}`, eventId: e.id, kind: e.type as CalKind, title: e.title, start: day(e.start), end: day(e.end),
      detail: [e.schoolClass ? `Classe ${e.schoolClass.name}` : "Toute l’école", e.description].filter(Boolean).join(" · "),
    })),
    ...homeworks.map((h): CalItem => ({
      key: `h${h.id}`, kind: "DEVOIR", title: `${h.subject.name} : ${h.title}`, start: day(h.dueDate), end: day(h.dueDate),
      detail: `Classe ${h.schoolClass.name}`,
    })),
    ...controls.map((c): CalItem => ({
      key: `c${c.id}`, kind: "EVALUATION", title: `${EVAL_TYPES[c.type] ?? "Évaluation"} ${c.subject.name} : ${c.title}`,
      start: day(c.date), end: day(c.date), detail: `Classe ${c.schoolClass.name} · ${c.durationMin} min`,
    })),
  ];
  return items.sort((a, b) => a.start.localeCompare(b.start) || a.title.localeCompare(b.title));
}
