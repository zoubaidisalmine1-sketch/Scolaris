"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireSession } from "@/lib/session";
import { scopedDb } from "@/lib/scoped-db";
import { teacherClassIds } from "@/lib/teacher-access";
import { logAudit } from "@/lib/audit";
import { notify, type NotificationInput } from "@/lib/notify";
import { fail, formToObject, zodErrors, type FormState } from "@/lib/form-state";
import { announcementSchema } from "@/lib/validations/announcement";

/**
 * Publication d'une annonce.
 * - Admin : toute l'école ou une classe.
 * - Enseignant : uniquement une de SES classes.
 * Les parents et élèves concernés reçoivent une notification.
 */
export async function saveAnnouncement(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireSession();
  if (user.schoolId == null || (user.role !== "ADMIN" && user.role !== "TEACHER")) {
    throw new Error("Seuls l’administration et les enseignants peuvent publier une annonce.");
  }
  const schoolId = user.schoolId;
  const db = scopedDb(schoolId);

  const raw = formToObject(formData);
  const parsed = announcementSchema.safeParse(raw);
  if (!parsed.success) return zodErrors(parsed.error, raw);
  const d = parsed.data;

  const classId = d.target === "ECOLE" ? null : Number(d.target.split("-")[1]);

  if (classId == null && user.role !== "ADMIN") {
    return fail("Seule l’administration peut écrire à toute l’école.", { target: ["Choix non autorisé."] }, raw);
  }
  if (classId != null) {
    if (!(await db.schoolClass.findFirst({ where: { id: classId } }))) {
      return fail("Classe introuvable.", { target: ["Classe introuvable."] }, raw);
    }
    if (user.role === "TEACHER") {
      const teacher = await db.teacher.findFirst({ where: { userId: Number(user.id) } });
      const mine = teacher ? await teacherClassIds(db, teacher.id) : [];
      if (!mine.includes(classId)) return fail("Vous ne pouvez écrire qu’aux classes dont vous avez la charge.", { target: ["Choix non autorisé."] }, raw);
    }
  }

  const authorId = Number(user.id);
  const announcement = await db.announcement.create({
    data: { schoolId, authorId, title: d.title, content: d.content, target: classId == null ? "ECOLE" : "CLASSE", classId },
  });

  // Destinataires : toute l'école, ou les élèves de la classe et leurs parents.
  let recipients: number[];
  if (classId == null) {
    recipients = (await db.user.findMany({ where: { active: true, id: { not: authorId } }, select: { id: true } })).map((u) => u.id);
  } else {
    const students = await db.student.findMany({
      where: { classId, status: "ACTIF" },
      select: { userId: true, parent: { select: { userId: true } } },
    });
    recipients = Array.from(new Set(students.flatMap((s) => [s.userId, ...(s.parent ? [s.parent.userId] : [])]))).filter((id) => id !== authorId);
  }

  const preview = d.content.length > 140 ? `${d.content.slice(0, 137)}…` : d.content;
  const items: NotificationInput[] = recipients.map((userId) => ({
    userId, type: "ANNONCE", link: "/annonces", title: `Annonce : ${d.title}`, message: preview,
  }));
  await notify(db, schoolId, items);

  await logAudit({ db, schoolId, userId: user.id, action: "ANNONCE_PUBLIEE", entity: "Announcement", entityId: announcement.id, meta: { destinataires: recipients.length } });
  revalidatePath("/annonces");
  revalidatePath("/notifications");
  redirect("/annonces");
}

/** Suppression : l'auteur, ou l'Admin de l'école. */
export async function deleteAnnouncement(formData: FormData): Promise<void> {
  const user = await requireSession();
  if (user.schoolId == null || (user.role !== "ADMIN" && user.role !== "TEACHER")) return;
  const db = scopedDb(user.schoolId);

  const id = Number(formData.get("id"));
  if (!Number.isInteger(id)) return;
  const a = await db.announcement.findFirst({ where: { id } });
  if (!a || (user.role === "TEACHER" && a.authorId !== Number(user.id))) return;

  await db.announcement.delete({ where: { id } });
  await logAudit({ db, schoolId: user.schoolId, userId: user.id, action: "ANNONCE_SUPPRIMEE", entity: "Announcement", entityId: id });
  revalidatePath("/annonces");
}
