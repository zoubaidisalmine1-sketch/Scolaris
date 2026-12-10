import { notFound } from "next/navigation";
import { requireSession } from "./session";
import { scopedDb } from "./scoped-db";

async function load() {
  const user = await requireSession();
  if (user.role !== "TEACHER" || user.schoolId == null) return null;
  const db = scopedDb(user.schoolId);
  const teacher = await db.teacher.findFirst({ where: { userId: Number(user.id) } });
  return teacher ? { user, schoolId: user.schoolId, db, teacher } : null;
}

/**
 * Pages de saisie : réservées à l'ENSEIGNANT (en classe).
 * L'Admin d'école est en lecture seule : il reçoit « Introuvable » sur toute page de saisie.
 */
export async function requireTeacher() {
  const ctx = await load();
  if (!ctx) notFound();
  return ctx;
}

/** Même règle pour les Server Actions : toute saisie d'un autre rôle est refusée. */
export async function requireTeacherAction() {
  const ctx = await load();
  if (!ctx) throw new Error("Seul l’enseignant peut effectuer cette saisie.");
  return ctx;
}
