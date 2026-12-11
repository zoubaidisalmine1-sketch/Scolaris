"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireSession } from "@/lib/session";
import { scopedDb } from "@/lib/scoped-db";
import { requireTeacherAction } from "@/lib/teacher-guards";
import { studentScope } from "@/lib/student-access";
import { logAudit } from "@/lib/audit";
import { deleteUpload, saveUpload, validateUpload } from "@/lib/storage";
import { deadlineOf, formatDeadline } from "@/lib/homework";
import { fail, formToObject, zodErrors, type FormState } from "@/lib/form-state";
import { homeworkSchema } from "@/lib/validations/homework";
import { notify } from "@/lib/notify";

const FUTURE = "La date limite doit être dans le futur.";

async function notifyClassRecipients(
  db: Awaited<ReturnType<typeof scopedDb>>,
  schoolId: number,
  classId: number,
  hwId: number,
  title: string,
  message: string,
  link: string | undefined = `/devoirs/${hwId}`,
) {
  const students = await db.student.findMany({
    where: { classId, status: "ACTIF" },
    include: { user: true, parent: { include: { user: true } } },
  });

  const recipientIds = new Set<number>();
  for (const student of students) {
    recipientIds.add(student.userId);
    if (student.parent?.userId) recipientIds.add(student.parent.userId);
  }

  await notify(db, schoolId, [...recipientIds].map((userId) => ({
    userId,
    type: "DEVOIR",
    link,
    title,
    message,
  })));
}

/**
 * Création / modification d'un devoir. SEUL l'enseignant (de la classe et de la matière) peut publier un devoir.
 * La date et l'heure limites sont obligatoires.
 */
export async function saveHomework(_prev: FormState, formData: FormData): Promise<FormState> {
  const { user, schoolId, db, teacher } = await requireTeacherAction();
  const raw = formToObject(formData);
  const parsed = homeworkSchema.safeParse(raw);
  if (!parsed.success) return zodErrors(parsed.error, raw);
  const d = parsed.data;
  const deadline = deadlineOf(d.dueDate, d.dueTime);

  const upload = formData.get("file");
  const file = upload instanceof File && upload.size > 0 ? upload : null;
  if (file) {
    const msg = validateUpload(file);
    if (msg) return fail(msg, { file: [msg] }, raw);
  }

  /* ------------------------------ Modification ------------------------------ */
  if (d.id) {
    const hw = await db.homework.findFirst({ where: { id: d.id, teacherId: teacher.id } }); // uniquement MES devoirs
    if (!hw) return fail("Devoir introuvable ou publié par un autre enseignant.", undefined, raw);

    const changedDeadline = +deadline !== +deadlineOf(hw.dueDate, hw.dueTime);
    const changedFile = !!file || (!!d.removeFile && !!hw.fileName);
    const changed = changedDeadline
      || hw.title !== d.title
      || hw.instructions !== d.instructions
      || changedFile;
    if (changedDeadline && deadline <= new Date()) return fail(FUTURE, { dueDate: [FUTURE] }, raw);

    let fileData: { fileName: string | null; filePath: string | null; fileSize: number | null } | undefined;
    if (file) {
      const saved = await saveUpload(schoolId, "devoirs", file);
      fileData = { fileName: saved.fileName, filePath: saved.relPath, fileSize: saved.size };
    } else if (d.removeFile) {
      fileData = { fileName: null, filePath: null, fileSize: null };
    }

    await db.homework.update({
      where: { id: hw.id },
      data: { title: d.title, instructions: d.instructions, dueDate: d.dueDate, dueTime: d.dueTime, ...(fileData ?? {}) },
    });
    if (fileData) await deleteUpload(hw.filePath); // l'ancien fichier n'est plus référencé

    await logAudit({ db, schoolId, userId: user.id, action: "DEVOIR_MODIFIE", entity: "Homework", entityId: hw.id });
    if (changed) {
      await notifyClassRecipients(
        db,
        schoolId,
        hw.classId,
        hw.id,
        `Devoir modifié : ${d.title}`,
        `Nouvelle date limite : ${formatDeadline(d.dueDate, d.dueTime)}.`,
      );
    }
    revalidatePath("/devoirs");
    revalidatePath(`/devoirs/${hw.id}`);
    revalidatePath("/calendrier");
    revalidatePath("/notifications", "layout");
    revalidatePath("/", "layout");
    redirect("/devoirs");
  }

  /* -------------------------------- Création -------------------------------- */
  const [classId, subjectId] = d.cours.split("-").map(Number);
  const assignment = await db.teacherAssignment.findFirst({ where: { teacherId: teacher.id, classId, subjectId } });
  if (!assignment) return fail("Vous n’enseignez pas cette matière dans cette classe.", { cours: ["Choix non autorisé."] }, raw);
  if (deadline <= new Date()) return fail(FUTURE, { dueDate: [FUTURE] }, raw);

  const saved = file ? await saveUpload(schoolId, "devoirs", file) : null;
  try {
    const hw = await db.homework.create({
      data: {
        schoolId, teacherId: teacher.id, subjectId, classId, title: d.title, instructions: d.instructions,
        dueDate: d.dueDate, dueTime: d.dueTime,
        fileName: saved?.fileName ?? null, filePath: saved?.relPath ?? null, fileSize: saved?.size ?? null,
      },
    });
    await logAudit({ db, schoolId, userId: user.id, action: "DEVOIR_CREE", entity: "Homework", entityId: hw.id });
    await notifyClassRecipients(
      db,
      schoolId,
      classId,
      hw.id,
      `Nouveau devoir : ${d.title}`,
      `Date limite : ${formatDeadline(d.dueDate, d.dueTime)}.`,
    );
  } catch (e) {
    await deleteUpload(saved?.relPath);
    throw e;
  }

  revalidatePath("/devoirs");
  revalidatePath("/calendrier");
  revalidatePath("/notifications", "layout");
  revalidatePath("/", "layout");
  redirect("/devoirs");
}

/** Suppression d'un de MES devoirs : retire aussi les remises des élèves et leurs fichiers. */
export async function deleteHomework(formData: FormData): Promise<void> {
  const { user, schoolId, db, teacher } = await requireTeacherAction();
  const id = Number(formData.get("id"));
  if (!Number.isInteger(id)) return;

  const hw = await db.homework.findFirst({ where: { id, teacherId: teacher.id } });
  if (!hw) return;

  const submissions = await db.homeworkSubmission.findMany({ where: { homeworkId: hw.id }, select: { filePath: true } });

  await db.$transaction(async (tx) => {
    await tx.homeworkSubmission.deleteMany({ where: { homeworkId: hw.id } });
    await tx.homeworkCompletion.deleteMany({ where: { homeworkId: hw.id } });
    await tx.homework.delete({ where: { id: hw.id } });
  });
  await Promise.all(submissions.map((s) => deleteUpload(s.filePath)));
  await deleteUpload(hw.filePath);

  await logAudit({ db, schoolId, userId: user.id, action: "DEVOIR_SUPPRIME", entity: "Homework", entityId: id });
  await notifyClassRecipients(
    db,
    schoolId,
    hw.classId,
    hw.id,
    `Devoir supprimé : ${hw.title}`,
    `Ce devoir a été retiré par l’enseignant.`,
    undefined,
  );
  revalidatePath("/devoirs");
  revalidatePath("/calendrier");
  revalidatePath("/notifications", "layout");
  revalidatePath("/", "layout");
}

/** « Fait / À faire » : l'élève (pour lui) ou le parent (pour SES enfants) marque l'avancement d'un devoir. */
export async function toggleHomeworkDone(formData: FormData): Promise<void> {
  const user = await requireSession();
  if (user.schoolId == null || (user.role !== "STUDENT" && user.role !== "PARENT")) return;
  const db = scopedDb(user.schoolId);

  const homeworkId = Number(formData.get("homeworkId"));
  const studentId = Number(formData.get("studentId"));
  if (!Number.isInteger(homeworkId) || !Number.isInteger(studentId)) return;

  const scope = await studentScope(user, db);
  if (!scope) return;
  const student = await db.student.findFirst({ where: { AND: [{ id: studentId }, scope] } });
  const hw = student?.classId ? await db.homework.findFirst({ where: { id: homeworkId, classId: student.classId } }) : null;
  if (!student || !hw) return; // pas SON enfant / pas un devoir de SA classe

  const existing = await db.homeworkCompletion.findFirst({ where: { homeworkId, studentId } });
  if (existing) {
    await db.homeworkCompletion.delete({ where: { id: existing.id } });
  } else {
    await db.homeworkCompletion.create({
      data: { schoolId: user.schoolId, homeworkId, studentId, markedBy: Number(user.id) },
    });
  }
  revalidatePath("/devoirs");
}
