import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { scopedDb } from "@/lib/scoped-db";
import { schoolAccessAllowed } from "@/lib/session";
import { studentScope } from "@/lib/student-access";
import { teacherClassIds } from "@/lib/teacher-access";
import { readSubmissionFile, submissionMime } from "@/lib/storage";

export const dynamic = "force-dynamic";

const notFound = () => new Response("Introuvable", { status: 404 });

/**
 * Téléchargement d'une remise d'élève. Aucun lien public : à chaque requête on vérifie
 *  1. la session, 2. l'école (scopedDb : la remise d'une autre école n'existe pas), 3. le droit sur CE fichier :
 *  - élève : uniquement SA remise
 *  - parent : uniquement la remise de SES enfants
 *  - enseignant : uniquement les remises des devoirs de SES classes
 *  - admin : lecture dans son école
 */
export async function GET(_req: Request, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  const user = session?.user;
  if (!user || user.schoolId == null) return new Response("Non autorisé", { status: 401 });
  if (!(await schoolAccessAllowed(user.schoolId))) return notFound();

  const id = Number(params.id);
  if (!Number.isInteger(id)) return notFound();

  const db = scopedDb(user.schoolId);
  const sub = await db.homeworkSubmission.findFirst({ where: { id }, include: { homework: true } });
  if (!sub) return notFound();

  let allowed = false;
  if (user.role === "ADMIN") {
    allowed = true;
  } else if (user.role === "TEACHER") {
    const teacher = await db.teacher.findFirst({ where: { userId: Number(user.id) } });
    allowed = !!teacher && (await teacherClassIds(db, teacher.id)).includes(sub.homework.classId);
  } else if (user.role === "STUDENT" || user.role === "PARENT") {
    const scope = await studentScope(user, db); // élève : lui-même ; parent : ses enfants
    const mine = scope ? await db.student.findFirst({ where: { AND: [{ id: sub.studentId }, scope] }, select: { id: true } }) : null;
    allowed = !!mine;
  }
  if (!allowed) return notFound();

  const data = await readSubmissionFile(user.schoolId, sub.filePath);
  if (!data) return notFound();

  return new Response(new Uint8Array(data), {
    headers: {
      "Content-Type": submissionMime(sub.fileName),
      "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(sub.fileName)}`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
    },
  });
}
