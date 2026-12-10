/**
 * Complète les données pour le Bloc 3B (idempotent) :
 * crée les évaluations (devoir, contrôle, oral) pour chaque classe/matière
 * et rattache les notes existantes à leur évaluation.
 */
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const day = (d: Date) => d.toISOString().slice(0, 10);

async function main() {
  const schools = await prisma.school.findMany();

  for (const school of schools) {
    const sid = school.id;
    if ((await prisma.control.count({ where: { schoolId: sid } })) > 0) {
      console.log(`  ${school.name} : évaluations déjà présentes`);
      continue;
    }

    const assignments = await prisma.teacherAssignment.findMany({ where: { schoolId: sid } });
    const plan = [
      { title: "Devoir 1", type: "DEVOIR", date: "2026-10-14", coefficient: 1, durationMin: 45, trimester: "T1" },
      { title: "Contrôle 1", type: "CONTROLE", date: "2026-11-18", coefficient: 2, durationMin: 60, trimester: "T1" },
      { title: "Oral 1", type: "ORAL", date: "2026-12-01", coefficient: 1, durationMin: 15, trimester: "T1" }, // sans notes : à saisir
      { title: "Contrôle 2", type: "CONTROLE", date: "2026-12-14", coefficient: 2, durationMin: 60, trimester: "T1" }, // à venir
    ];

    const byKey = new Map<string, number>(); // classe-matière-jour -> id du contrôle
    for (const a of assignments) {
      for (const p of plan) {
        const c = await prisma.control.create({
          data: {
            schoolId: sid, teacherId: a.teacherId, subjectId: a.subjectId, classId: a.classId,
            title: p.title, type: p.type, date: new Date(`${p.date}T00:00:00Z`),
            durationMin: p.durationMin, coefficient: p.coefficient, trimester: p.trimester,
          },
        });
        byKey.set(`${a.classId}-${a.subjectId}-${p.date}`, c.id);
      }
    }

    const grades = await prisma.grade.findMany({ where: { schoolId: sid, controlId: null }, include: { student: true } });
    for (const g of grades) {
      if (!g.student.classId) continue;
      const id = byKey.get(`${g.student.classId}-${g.subjectId}-${day(g.date)}`);
      if (id) await prisma.grade.update({ where: { id: g.id }, data: { controlId: id } });
    }

    console.log(`  ${school.name} : ${byKey.size} évaluations créées, ${grades.length} notes rattachées`);
  }
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
