import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { scopedDb } from "@/lib/scoped-db";
import { schoolAccessAllowed } from "@/lib/session";
import { studentScope } from "@/lib/student-access";
import { teacherClassIds } from "@/lib/teacher-access";
import { mimeFor, readUpload } from "@/lib/storage";

export const dynamic = "force-dynamic";

const notFound = () => new Response("Introuvable", { status: 404 });

/**
 * Téléchargement du fichier d'un devoir.
 * Aucun lien public : on vérifie la session, l'école, puis le droit de voir ce devoir.
 */
export async function GET(_req: Request, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  const user = session?.user;
  if (!user || user.schoolId == null) return new Response("Non autorisé", { status: 401 });
  if (!(await schoolAccessAllowed(user.schoolId))) return notFound();

  const id = Number(params.id);
  if (!Number.isInteger(id)) return notFound();

  const db = scopedDb(user.schoolId); // le devoir d'une autre école n'est jamais trouvé
  const hw = await db.homework.findFirst({ where: { id } });
  if (!hw || !hw.filePath || !hw.fileName) return notFound();

  let allowed = false;
  if (user.role === "ADMIN") {
    allowed = true;
  } else if (user.role === "TEACHER") {
    const teacher = await db.teacher.findFirst({ where: { userId: Number(user.id) } });
    allowed = !!teacher && (hw.teacherId === teacher.id || (await teacherClassIds(db, teacher.id)).includes(hw.classId));
  } else if (user.role === "PARENT" || user.role === "STUDENT") {
    const scope = await studentScope(user, db);
    const kids = scope ? await db.student.findMany({ where: scope, select: { classId: true } }) : [];
    allowed = kids.some((k) => k.classId === hw.classId);
  }
  if (!allowed) return notFound();

  const data = await readUpload(user.schoolId, hw.filePath);
  if (!data) return notFound();

  return new Response(new Uint8Array(data), {
    headers: {
      "Content-Type": mimeFor(hw.fileName),
      "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(hw.fileName)}`,
      "Cache-Control": "private, no-store",
    },
  });
}
