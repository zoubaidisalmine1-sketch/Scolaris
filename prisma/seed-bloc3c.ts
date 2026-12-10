/**
 * Données de démonstration du Bloc 3C (idempotent : une table déjà remplie n'est pas touchée) :
 * devoirs + statuts « fait », calendrier scolaire, emploi du temps, annonces.
 */
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const d = (s: string) => new Date(`${s}T00:00:00Z`);

const HOMEWORK: Record<string, [string, string]> = {
  "Mathématiques": ["Exercices de calcul", "Faire les exercices 3 à 6 de la page 24 du manuel, en détaillant les calculs."],
  "Français": ["Lecture et compréhension", "Lire le texte de la leçon et répondre par écrit aux cinq questions."],
  "Arabe": ["Dictée à préparer", "Apprendre l'orthographe des mots de la liste et s'entraîner à la dictée."],
  "Sciences": ["Observation", "Observer et noter pendant trois jours la météo, puis compléter le tableau."],
  "Anglais": ["Vocabulary", "Learn the new words of the unit and write one sentence with each of them."],
};

const SLOTS = [["08:00", "09:00"], ["09:00", "10:00"], ["10:15", "11:15"], ["11:15", "12:15"], ["14:00", "15:00"], ["15:00", "16:00"]];

async function main() {
  const schools = await prisma.school.findMany();

  for (const school of schools) {
    const sid = school.id;
    const assignments = await prisma.teacherAssignment.findMany({ where: { schoolId: sid }, include: { subject: true } });
    const classes = await prisma.schoolClass.findMany({ where: { schoolId: sid }, orderBy: { name: "asc" } });

    /* ---------------- Devoirs ---------------- */
    if ((await prisma.homework.count({ where: { schoolId: sid } })) === 0) {
      for (const a of assignments) {
        const [title, instructions] = HOMEWORK[a.subject.name] ?? ["Exercices", "Faire les exercices indiqués en classe."];
        const students = await prisma.student.findMany({ where: { schoolId: sid, classId: a.classId } });

        for (const due of ["2026-11-25", "2026-12-10"]) {
          const hw = await prisma.homework.create({
            data: { schoolId: sid, teacherId: a.teacherId, subjectId: a.subjectId, classId: a.classId, title, instructions, dueDate: d(due) },
          });
          const done = students.filter((s) => (due === "2026-11-25" ? (s.id + hw.id) % 5 !== 0 : (s.id + hw.id) % 7 === 0));
          if (done.length) {
            await prisma.homeworkCompletion.createMany({
              data: done.map((s) => ({ schoolId: sid, homeworkId: hw.id, studentId: s.id, markedBy: s.userId })),
            });
          }
        }
      }
    }

    /* ---------------- Calendrier scolaire (exemples) ---------------- */
    if ((await prisma.calendarEvent.count({ where: { schoolId: sid } })) === 0) {
      const events = [
        ["Fête de l'Évacuation", "FERIE", "2026-10-15", "2026-10-15"],
        ["Réunion parents-enseignants", "EVENEMENT", "2026-12-12", "2026-12-12"],
        ["Examens du 1er trimestre", "EXAMEN", "2026-12-14", "2026-12-18"],
        ["Vacances d'hiver (exemple)", "VACANCES", "2026-12-28", "2027-01-03"],
        ["Fête de la Révolution et de la Jeunesse", "FERIE", "2027-01-14", "2027-01-14"],
        ["Fête de l'Indépendance", "FERIE", "2027-03-20", "2027-03-20"],
        ["Journée des Martyrs", "FERIE", "2027-04-09", "2027-04-09"],
        ["Fête du Travail", "FERIE", "2027-05-01", "2027-05-01"],
      ];
      await prisma.calendarEvent.createMany({
        data: events.map(([title, type, start, end]) => ({ schoolId: sid, title, type, start: d(start), end: d(end) })),
      });
    }

    /* ---------------- Emploi du temps (partiel : 8 cours par classe, sans aucun conflit) ---------------- */
    if ((await prisma.schedule.count({ where: { schoolId: sid } })) === 0) {
      const busyTeacher = new Set<string>();
      const busyClass = new Set<string>();

      for (let ci = 0; ci < classes.length; ci++) {
        const c = classes[ci];
        const mine = assignments.filter((a) => a.classId === c.id).sort((a, b) => a.subjectId - b.subjectId);
        let placed = 0;

        for (let i = 0; placed < 8 && mine.length > 0 && i < mine.length * 3; i++) {
          const a = mine[i % mine.length];
          for (let attempt = 0; attempt < 30; attempt++) {
            const day = 1 + ((ci + placed + attempt) % 5);
            const si = (placed + attempt) % SLOTS.length;
            const kt = `${a.teacherId}-${day}-${si}`;
            const kc = `${c.id}-${day}-${si}`;
            if (busyTeacher.has(kt) || busyClass.has(kc)) continue;
            busyTeacher.add(kt);
            busyClass.add(kc);
            await prisma.schedule.create({
              data: {
                schoolId: sid, classId: c.id, teacherId: a.teacherId, subjectId: a.subjectId, dayOfWeek: day,
                startTime: SLOTS[si][0], endTime: SLOTS[si][1], room: c.room ?? `Salle ${ci + 1}`,
              },
            });
            placed++;
            break;
          }
        }
      }
    }

    /* ---------------- Annonces ---------------- */
    if ((await prisma.announcement.count({ where: { schoolId: sid } })) === 0) {
      const admin = await prisma.user.findFirst({ where: { schoolId: sid, role: "ADMIN" } });
      const teacher = await prisma.teacher.findFirst({ where: { schoolId: sid }, orderBy: { id: "asc" }, include: { user: true } });
      const firstClass = classes[0];

      if (admin) {
        const a1 = await prisma.announcement.create({
          data: {
            schoolId: sid, authorId: admin.id, target: "ECOLE", title: "Réunion parents-enseignants",
            content: "Chers parents, une réunion parents-enseignants aura lieu le samedi 12 décembre. Merci de votre présence.",
          },
        });
        const everyone = await prisma.user.findMany({ where: { schoolId: sid, active: true, id: { not: admin.id } }, select: { id: true } });
        await prisma.notification.createMany({
          data: everyone.map((u) => ({
            schoolId: sid, userId: u.id, type: "ANNONCE", link: "/annonces",
            title: `Annonce : ${a1.title}`, message: a1.content,
          })),
        });
      }

      if (teacher && firstClass) {
        const a2 = await prisma.announcement.create({
          data: {
            schoolId: sid, authorId: teacher.userId, target: "CLASSE", classId: firstClass.id, title: "Matériel pour la semaine prochaine",
            content: "Merci d'apporter une règle, une équerre et des crayons de couleur pour la séance de géométrie.",
          },
        });
        const students = await prisma.student.findMany({ where: { schoolId: sid, classId: firstClass.id, status: "ACTIF" }, include: { parent: true } });
        const ids = Array.from(new Set(students.flatMap((s) => [s.userId, ...(s.parent ? [s.parent.userId] : [])])));
        await prisma.notification.createMany({
          data: ids.map((userId) => ({
            schoolId: sid, userId, type: "ANNONCE", link: "/annonces", title: `Annonce : ${a2.title}`, message: a2.content,
          })),
        });
      }
    }

    console.log(`  ${school.name} : données du Bloc 3C complétées`);
  }
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
