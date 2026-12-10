/**
 * Complète les données du Bloc 1 pour le Bloc 2 (idempotent : peut être relancé sans doublons).
 * - sexe des élèves, inscriptions 2026-2027 à partir de la classe actuelle
 * - prénom / nom / téléphone des enseignants, matières enseignées
 * - salle + enseignant principal des classes, enseignant référent des matières
 */
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const YEAR = "2026-2027";
const FEMALE = new Set(["Mariem", "Salma", "Nour", "Eya", "Rania", "Ines", "Lina", "Farah", "Sarra", "Maya", "Khadija", "Yasmine", "Aya", "Dorra", "Nada"]);

async function main() {
  const schools = await prisma.school.findMany();

  for (const school of schools) {
    const sid = school.id;

    const students = await prisma.student.findMany({ where: { schoolId: sid } });
    for (const s of students) {
      if (!s.gender) {
        await prisma.student.update({ where: { id: s.id }, data: { gender: FEMALE.has(s.firstName) ? "F" : "M" } });
      }
      if (s.classId) {
        const existing = await prisma.enrollment.findFirst({ where: { studentId: s.id, schoolYear: YEAR } });
        if (!existing) {
          await prisma.enrollment.create({
            data: { schoolId: sid, studentId: s.id, classId: s.classId, schoolYear: YEAR, enrolledAt: new Date("2026-09-01"), status: "INSCRIT" },
          });
        }
      }
    }

    const teachers = await prisma.teacher.findMany({
      where: { schoolId: sid },
      include: { user: true, assignments: true },
      orderBy: { id: "asc" },
    });
    for (let i = 0; i < teachers.length; i++) {
      const t = teachers[i];
      const [first, ...rest] = t.user.name.split(" ");
      await prisma.teacher.update({
        where: { id: t.id },
        data: {
          firstName: t.firstName ?? first,
          lastName: t.lastName ?? rest.join(" "),
          phone: t.phone ?? `+216 2${i} 111 22${i}`,
        },
      });
      const subjectIds = Array.from(new Set(t.assignments.map((a) => a.subjectId)));
      for (const subjectId of subjectIds) {
        const link = await prisma.teacherSubject.findFirst({ where: { teacherId: t.id, subjectId } });
        if (!link) await prisma.teacherSubject.create({ data: { schoolId: sid, teacherId: t.id, subjectId } });
      }
    }

    const classes = await prisma.schoolClass.findMany({ where: { schoolId: sid }, orderBy: { name: "asc" } });
    for (let i = 0; i < classes.length; i++) {
      const c = classes[i];
      await prisma.schoolClass.update({
        where: { id: c.id },
        data: {
          room: c.room ?? `Salle ${i + 1}`,
          mainTeacherId: c.mainTeacherId ?? (teachers.length ? teachers[i % teachers.length].id : null),
        },
      });
    }

    const subjects = await prisma.subject.findMany({ where: { schoolId: sid } });
    for (const sub of subjects) {
      if (sub.teacherId) continue;
      const a = await prisma.teacherAssignment.findFirst({ where: { schoolId: sid, subjectId: sub.id } });
      if (a) await prisma.subject.update({ where: { id: sub.id }, data: { teacherId: a.teacherId } });
    }

    console.log(`  ${school.name} : données du Bloc 2 complétées`);
  }
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
