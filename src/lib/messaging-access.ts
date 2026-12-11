import type { ScopedDb } from "@/lib/scoped-db";

export type MessagingContact = { id: number; name: string; role: string };
type MessagingUser = { id: string; role: string };

export async function messagingContacts(db: ScopedDb, user: MessagingUser): Promise<MessagingContact[]> {
  const userId = Number(user.id);
  const admins = await db.user.findMany({
    where: { id: { not: userId }, active: true, role: "ADMIN" },
    select: { id: true, name: true, role: true },
  });

  if (user.role === "ADMIN") {
    return db.user.findMany({
      where: { id: { not: userId }, active: true, role: { in: ["ADMIN", "TEACHER", "STUDENT"] } },
      orderBy: { name: "asc" },
      select: { id: true, name: true, role: true },
    });
  }

  if (user.role === "TEACHER") {
    const teacher = await db.teacher.findFirst({ where: { userId } });
    if (!teacher) return admins;
    const assignments = await db.teacherAssignment.findMany({
      where: { teacherId: teacher.id },
      select: { classId: true },
    });
    const classIds = Array.from(new Set(assignments.map((a) => a.classId)));
    if (!classIds.length) return admins;

    const students = await db.student.findMany({
      where: {
        classId: { in: classIds },
        status: "ACTIF",
        userId: { not: userId },
        user: { active: true },
      },
      select: { user: { select: { id: true, name: true, role: true } } },
    });
    return mergeContacts(admins, students.map((s) => s.user));
  }

  if (user.role === "STUDENT") {
    const student = await db.student.findFirst({ where: { userId, status: "ACTIF" }, select: { classId: true } });
    if (!student?.classId) return admins;
    const assignments = await db.teacherAssignment.findMany({
      where: { classId: student.classId },
      select: { teacherId: true },
    });
    const teacherIds = Array.from(new Set(assignments.map((a) => a.teacherId)));
    const teachers = teacherIds.length
      ? await db.teacher.findMany({
          where: { id: { in: teacherIds }, user: { active: true } },
          select: { user: { select: { id: true, name: true, role: true } } },
        })
      : [];
    return mergeContacts(admins, teachers.map((t) => t.user));
  }

  return [];
}

function mergeContacts(
  first: MessagingContact[],
  second: MessagingContact[],
): MessagingContact[] {
  return Array.from(new Map([...first, ...second].map((contact) => [contact.id, contact])).values())
    .sort((a, b) => a.name.localeCompare(b.name, "fr"));
}
