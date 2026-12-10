import { formatDate } from "./format";

export type HomeworkStatus = "A_FAIRE" | "REMIS" | "FAIT" | "EN_RETARD";

export const HOMEWORK_STATUS_LABEL: Record<HomeworkStatus, string> = {
  A_FAIRE: "À faire",
  REMIS: "Remis",
  FAIT: "Fait",
  EN_RETARD: "En retard",
};

/** Instant exact de la date limite. La Tunisie est à UTC+1 toute l'année (pas d'heure d'été). */
export function deadlineOf(dueDate: Date, dueTime?: string | null) {
  const time = /^([01]\d|2[0-3]):[0-5]\d$/.test(dueTime ?? "") ? dueTime! : "23:59";
  return new Date(`${dueDate.toISOString().slice(0, 10)}T${time}:00+01:00`);
}

/** Vrai quand la date limite (date + heure) est dépassée. Utilisé aussi par les Server Actions. */
export function isPastDeadline(hw: { dueDate: Date; dueTime?: string | null }, now = new Date()) {
  return deadlineOf(hw.dueDate, hw.dueTime) < now;
}

export function formatDeadline(dueDate: Date, dueTime?: string | null) {
  return `${formatDate(dueDate)} à ${/^([01]\d|2[0-3]):[0-5]\d$/.test(dueTime ?? "") ? dueTime : "23:59"}`;
}

/**
 * Remis si une remise existe ; fait si l'élève l'a coché ; sinon en retard une fois la date limite
 * (date + heure) dépassée ; sinon à faire.
 */
export function homeworkStatus(dueDate: Date, done: boolean, dueTime?: string | null, submitted = false): HomeworkStatus {
  if (submitted) return "REMIS";
  if (done) return "FAIT";
  return isPastDeadline({ dueDate, dueTime }) ? "EN_RETARD" : "A_FAIRE";
}
