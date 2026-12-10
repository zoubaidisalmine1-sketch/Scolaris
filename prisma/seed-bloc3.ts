/**
 * Complète les données pour le Bloc 3A (idempotent : peut être relancé sans doublons).
 * - rattache les absences existantes à une classe, durée des retards
 * - quelques sanctions de démonstration
 * - une notification d'absence par parent
 */
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const fmt = (d: Date) => new Intl.DateTimeFormat("fr-FR", { timeZone: "UTC" }).format(d);

async function main() {
  const schools = await prisma.school.findMany();

  for (const school of schools) {
    const sid = school.id;

    const rows = await prisma.attendance.findMany({ where: { schoolId: sid, classId: null }, include: { student: true } });
    for (const a of rows) {
      await prisma.attendance.update({
        where: { id: a.id },
        data: { classId: a.student.classId, lateMinutes: a.status === "RETARD" ? (a.lateMinutes ?? 5 + (a.id % 4) * 5) : null },
      });
    }

    if ((await prisma.sanction.count({ where: { schoolId: sid } })) === 0) {
      const teacher = await prisma.teacher.findFirst({ where: { schoolId: sid }, orderBy: { id: "asc" } });
      const students = await prisma.student.findMany({ where: { schoolId: sid, classId: { not: null } }, orderBy: { id: "asc" }, take: 3 });
      const demo = [
        { type: "AVERTISSEMENT", reason: "Bavardages répétés pendant le cours.", date: "2026-11-10" },
        { type: "RETENUE", reason: "Devoir non rendu à trois reprises.", date: "2026-11-17" },
        { type: "AVERTISSEMENT", reason: "Oubli répété du matériel scolaire.", date: "2026-11-24" },
      ];
      if (teacher) {
        for (let i = 0; i < students.length; i++) {
          await prisma.sanction.create({
            data: {
              schoolId: sid, studentId: students[i].id, teacherId: teacher.id, type: demo[i].type, reason: demo[i].reason,
              date: new Date(`${demo[i].date}T00:00:00Z`), createdBy: teacher.id,
            },
          });
        }
      }
    }

    const parents = await prisma.parent.findMany({ where: { schoolId: sid }, include: { students: true } });
    for (const p of parents) {
      if (await prisma.notification.findFirst({ where: { userId: p.userId, type: "ABSENCE" } })) continue;
      const a = await prisma.attendance.findFirst({
        where: { studentId: { in: p.students.map((s) => s.id) }, status: { in: ["ABSENT_JUSTIFIE", "ABSENT_NON_JUSTIFIE"] } },
        orderBy: { date: "desc" },
        include: { student: true },
      });
      if (!a) continue;
      await prisma.notification.create({
        data: {
          schoolId: sid, userId: p.userId, type: "ABSENCE", link: "/absences",
          title: `Absence de ${a.student.firstName}`,
          message: `${a.student.firstName} ${a.student.lastName} était absent(e) le ${fmt(a.date)} — ${
            a.status === "ABSENT_JUSTIFIE" ? "absence justifiée" : "absence non justifiée"
          }.`,
        },
      });
    }

    console.log(`  ${school.name} : données du Bloc 3A complétées`);
  }
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
