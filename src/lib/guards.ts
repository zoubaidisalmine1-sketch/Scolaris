import { notFound } from "next/navigation";
import { requireSession } from "./session";
import { scopedDb } from "./scoped-db";

/**
 * Pages réservées à l'Admin d'école. Le schoolId vient de la session.
 * Tout autre rôle (Super Admin compris) reçoit « Introuvable ».
 */
export async function requireAdmin() {
  const user = await requireSession();
  if (user.role !== "ADMIN" || user.schoolId == null) notFound();
  return { user, schoolId: user.schoolId, db: scopedDb(user.schoolId) };
}

/** Même contrôle pour les Server Actions : on refuse explicitement, sans rendre de page. */
export async function requireAdminAction() {
  const user = await requireSession();
  if (user.role !== "ADMIN" || user.schoolId == null) {
    throw new Error("Action réservée à l’administrateur de l’école.");
  }
  return { user, schoolId: user.schoolId, db: scopedDb(user.schoolId) };
}
