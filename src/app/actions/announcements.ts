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
 * L’administration choisit la portée et le groupe de destinataires.
 * L’enseignant publie uniquement pour ses classes, aux élèves et/ou parents.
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
  const audiencesForRole = user.role === "ADMIN"
    ? ["TOUS", "ELEVES", "PARENTS", "ENSEIGNANTS", "ADMINISTRATION"]
    : ["TOUS", "ELEVES", "PARENTS"];
  if (!audiencesForRole.includes(d.audience)) {
    return fail("Vous ne pouvez pas sélectionner ce groupe de destinataires.", { audience: ["Choix non autorisé."] }, raw);
  }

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
    data: {
      schoolId, authorId, title: d.title, content: d.content,
      target: classId == null ? "ECOLE" : "CLASSE", audience: d.audience, classId,
    },
  });

  const roleForAudience: Record<string, string[]> = {
    ELEVES: ["STUDENT"],
    PARENTS: ["PARENT"],
    ENSEIGNANTS: ["TEACHER"],
    ADMINISTRATION: ["ADMIN"],
  };
  let recipients: number[];
  if (classId == null) {
    const roles = d.audience === "TOUS" ? ["ADMIN", "TEACHER", "PARENT", "STUDENT"] : roleForAudience[d.audience];
    recipients = (await db.user.findMany({
      where: { active: true, id: { not: authorId }, role: { in: roles } },
      select: { id: true },
    })).map((u) => u.id);
  } else {
    const ids = new Set<number>();
    if (d.audience === "TOUS" || d.audience === "ELEVES") {
      const students = await db.student.findMany({
        where: { classId, status: "ACTIF" },
        select: { userId: true },
      });
      students.forEach((s) => ids.add(s.userId));
    }
    if (d.audience === "TOUS" || d.audience === "PARENTS") {
      const students = await db.student.findMany({
        where: { classId, status: "ACTIF", parentId: { not: null } },
        select: { parent: { select: { userId: true } } },
      });
      students.forEach((s) => { if (s.parent) ids.add(s.parent.userId); });
    }
    if (d.audience === "ENSEIGNANTS") {
      const assignments = await db.teacherAssignment.findMany({ where: { classId }, select: { teacherId: true } });
      const teacherIds = Array.from(new Set(assignments.map((a) => a.teacherId)));
      const teachers = await db.teacher.findMany({ where: { id: { in: teacherIds } }, select: { userId: true } });
      teachers.forEach((t) => ids.add(t.userId));
    }
    if (d.audience === "ADMINISTRATION") {
      const admins = await db.user.findMany({ where: { active: true, role: "ADMIN" }, select: { id: true } });
      admins.forEach((admin) => ids.add(admin.id));
    }
    const activeUsers = await db.user.findMany({
      where: { id: { in: Array.from(ids), not: authorId }, active: true },
      select: { id: true },
    });
    recipients = activeUsers.map((recipient) => recipient.id);
  }

  const preview = d.content.length > 140 ? `${d.content.slice(0, 137)}…` : d.content;
  const items: NotificationInput[] = recipients.map((userId) => ({
    userId, type: "ANNONCE", link: "/annonces", title: `Annonce : ${d.title}`, message: preview,
  }));
  await notify(db, schoolId, items);

  await logAudit({
    db, schoolId, userId: user.id, action: "ANNONCE_PUBLIEE", entity: "Announcement",
    entityId: announcement.id, meta: { destinataires: recipients.length, audience: d.audience },
  });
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
