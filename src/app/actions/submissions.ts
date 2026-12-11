"use server";

import { revalidatePath } from "next/cache";
import { requireSession } from "@/lib/session";
import { scopedDb } from "@/lib/scoped-db";
import { studentScope } from "@/lib/student-access";
import { logAudit } from "@/lib/audit";
import { notify } from "@/lib/notify";
import { formatDateTime } from "@/lib/format";
import { isPastDeadline } from "@/lib/homework";
import { deleteUpload, saveSubmissionFile, validateSubmissionMeta } from "@/lib/storage";
import { fail, type FormState } from "@/lib/form-state";

const LATE = "Date limite dépassée";

/**
 * Remise d'un devoir par l'ÉLÈVE (jamais par son parent, l'admin ou l'enseignant).
 * - 1 seule remise par élève et par devoir : renvoyer avant la date limite remplace l'ancien fichier.
 * - La date limite est RE-VÉRIFIÉE ici, côté serveur, quoi que dise le navigateur.
 */
export async function submitHomework(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireSession();
  if (user.role !== "STUDENT" || !Number.isInteger(user.schoolId)) return fail("Seul l’élève peut remettre son travail.");
  const schoolId = Number(user.schoolId); // session uniquement
  const db = scopedDb(schoolId);

  const homeworkId = Number(formData.get("homeworkId"));
  if (!Number.isInteger(homeworkId)) return fail("Devoir introuvable.");

  // L'élève est TOUJOURS déduit de la session, jamais du formulaire.
  const scope = await studentScope(user, db);
  const student = scope ? await db.student.findFirst({ where: { AND: [scope, { status: "ACTIF" }] } }) : null;
  if (!student || !student.classId) return fail("Aucun dossier élève actif n’est rattaché à votre compte.");

  // Le devoir doit être celui de SA classe, dans SON école.
  const hw = await db.homework.findFirst({
    where: { id: homeworkId, classId: student.classId },
    include: { subject: true, teacher: true, schoolClass: true },
  });
  if (!hw) return fail("Devoir introuvable.");

  // Vérification n°1 de la date limite (date + heure).
  if (isPastDeadline(hw)) return fail(LATE);

  const upload = formData.get("file");
  if (!(upload instanceof File)) return fail("Choisissez un fichier à envoyer.");
  if (upload.size === 0) return fail("Choisissez un fichier à envoyer.");
  const submittedFile = upload;
  const metaError = validateSubmissionMeta(submittedFile);
  if (metaError) return fail(metaError);

  const saved = await saveSubmissionFile(schoolId, submittedFile);
  if ("error" in saved && saved.error) return fail(saved.error);

  // Vérification n°2, juste avant d'écrire en base (au cas où la limite tombe pendant l'envoi).
  if (isPastDeadline(hw)) {
    await deleteUpload(saved.relPath);
    return fail(LATE);
  }

  const existing = await db.homeworkSubmission.findFirst({ where: { homeworkId, studentId: student.id } });
  const now = new Date();
  try {
    if (existing) {
      await db.homeworkSubmission.update({
        where: { id: existing.id },
        data: { fileName: saved.fileName, filePath: saved.relPath, fileSize: saved.size, fileType: saved.type, submittedAt: now, status: "REMIS", createdBy: Number(user.id) },
      });
    } else {
      await db.homeworkSubmission.create({
        data: {
          schoolId, homeworkId, studentId: student.id, fileName: saved.fileName, filePath: saved.relPath,
          fileSize: saved.size, fileType: saved.type, submittedAt: now, status: "REMIS", createdBy: Number(user.id),
        },
      });
    }
  } catch (e) {
    await deleteUpload(saved.relPath);
    if ((e as { code?: string }).code === "P2002") return fail("Une remise est déjà en cours. Réessayez.");
    throw e;
  }
  if (existing) await deleteUpload(existing.filePath); // l'ancien fichier est remplacé

  await notify(db, schoolId, [{
    userId: hw.teacher.userId, type: "REMISE", link: `/devoirs/${hw.id}`,
    title: `${student.firstName} a ${existing ? "renvoyé" : "remis"} le devoir ${hw.subject.name}`,
    message: `« ${hw.title} » — classe ${hw.schoolClass.name}, le ${formatDateTime(now)}.`,
  }]);
  await logAudit({
    db, schoolId, userId: user.id, action: existing ? "REMISE_REMPLACEE" : "REMISE_DEVOIR", entity: "HomeworkSubmission",
    meta: { homeworkId, fileSize: saved.size },
  });

  revalidatePath("/devoirs");
  revalidatePath(`/devoirs/${hw.id}`);
  revalidatePath("/notifications");
  revalidatePath("/dashboard");

  return { ok: true, message: `${existing ? "Votre travail a été remplacé" : "Votre travail a été remis"} le ${formatDateTime(now)}.` };
}
