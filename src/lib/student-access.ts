import type { Prisma } from "@prisma/client";
import type { ScopedDb } from "./scoped-db";

type SessionUser = { id: string; role: string };

/**
 * Quels élèves l'utilisateur peut-il voir ? (en plus du filtre d'école déjà appliqué par scopedDb)
 * - Admin : tous les élèves de son école
 * - Enseignant : élèves des classes qu'il enseigne ou dont il est l'enseignant principal
 * - Parent : ses enfants uniquement
 * - Élève : lui-même uniquement
 * Renvoie null si le rôle n'a aucun accès.
 */
export async function studentScope(user: SessionUser, db: ScopedDb): Promise<Prisma.StudentWhereInput | null> {
  const uid = Number(user.id);

  switch (user.role) {
    case "ADMIN":
      return {};
    case "TEACHER": {
      const teacher = await db.teacher.findFirst({ where: { userId: uid } });
      if (!teacher) return { id: -1 };
      const [assigned, main] = await Promise.all([
        db.teacherAssignment.findMany({ where: { teacherId: teacher.id }, select: { classId: true } }),
        db.schoolClass.findMany({ where: { mainTeacherId: teacher.id }, select: { id: true } }),
      ]);
      const ids = Array.from(new Set([...assigned.map((a) => a.classId), ...main.map((c) => c.id)]));
      return { classId: { in: ids } };
    }
    case "PARENT": {
      const parent = await db.parent.findFirst({ where: { userId: uid } });
      return parent ? { parentId: parent.id } : { id: -1 };
    }
    case "STUDENT":
      return { userId: uid };
    default:
      return null;
  }
}
