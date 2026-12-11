import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();
const PASSWORD = "demo1234";

const FIRST = ["Yassine","Amine","Mariem","Salma","Ahmed","Nour","Eya","Skander","Rania","Mehdi","Ines","Wassim","Lina","Aziz","Farah","Omar","Sarra","Hamza","Maya","Youssef","Khadija","Rayan","Yasmine","Ali","Aya","Bilel","Dorra","Iyed","Malek","Nada"];
const LAST = ["Ben Salah","Trabelsi","Chebbi","Jebali","Mansouri","Gharbi","Bouzid","Khemiri","Hammami","Sassi","Zouari","Mejri","Dridi","Ayari","Karoui"];
const PARENT_FIRST = ["Mohamed","Fatma","Karim","Leila","Hichem","Souad","Slim","Amel","Nabil","Hela","Walid","Imen","Fares","Olfa","Tarek"];
const SUBJECTS: [string, number][] = [["Mathématiques",3],["Français",3],["Arabe",3],["Sciences",2],["Anglais",2]];

type SchoolCfg = {
  code: "a" | "b"; domain: string; name: string; adminName: string;
  status: string; plan: string; subscriptionEnd: Date; seed: number; nameOffset: number; fee: number;
  teachers: { name: string; subjects: string[] }[];
  classes: { name: string; level: string; levelNumber: number; capacity: number; count: number }[];
};

function mulberry32(a: number) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

async function seedSchool(cfg: SchoolCfg, hash: string) {
  const rand = mulberry32(cfg.seed);
  const pick = (n: number) => Math.floor(rand() * n);
  const between = (a: string, b: string) => new Date(+new Date(a) + rand() * (+new Date(b) - +new Date(a)));
  const email = (prefix: string, n: number) =>
    n === 1 ? `${prefix}.${cfg.code}@${cfg.domain}` : `${prefix}${n}.${cfg.code}@${cfg.domain}`;
  const upperCode = cfg.code.toUpperCase();

  const school = await prisma.school.create({
    data: { name: cfg.name, status: cfg.status, plan: cfg.plan, subscriptionEnd: cfg.subscriptionEnd },
  });
  const sid = school.id;

  const subjects: Array<{ id: number; name: string }> = [];
  for (const [name, coefficient] of SUBJECTS) {
    subjects.push(await prisma.subject.create({ data: { schoolId: sid, name, coefficient } }));
  }
  const classes: Array<{ id: number }> = [];
  for (const c of cfg.classes) {
    classes.push(await prisma.schoolClass.create({ data: { schoolId: sid, name: c.name, level: c.level, capacity: c.capacity } }));
  }

  await prisma.user.create({
    data: { email: email("admin", 1), password: hash, name: cfg.adminName, role: "ADMIN", schoolId: sid },
  });

  // Enseignants
  const teachers: Array<{ id: number }> = [];
  for (let i = 0; i < cfg.teachers.length; i++) {
    const t = cfg.teachers[i];
    const u = await prisma.user.create({
      data: { email: email("prof", i + 1), password: hash, name: t.name, role: "TEACHER", schoolId: sid },
    });
    const main = subjects.find((s) => s.name === t.subjects[0])!;
    teachers.push(await prisma.teacher.create({ data: { schoolId: sid, userId: u.id, subjectId: main.id } }));
  }
  const teacherFor = (subjectName: string) =>
    teachers[Math.max(0, cfg.teachers.findIndex((t) => t.subjects.includes(subjectName)))];

  await prisma.teacherAssignment.createMany({
    data: classes.flatMap((c) =>
      subjects.map((s) => ({ schoolId: sid, teacherId: teacherFor(s.name).id, classId: c.id, subjectId: s.id }))
    ),
  });

  // Parents (environ 1 parent pour 2 élèves)
  const total = cfg.classes.reduce((n, c) => n + c.count, 0);
  const parentCount = Math.ceil(total / 2);
  const parents = [];
  for (let p = 0; p < parentCount; p++) {
    const last = LAST[(p + cfg.nameOffset) % LAST.length];
    const u = await prisma.user.create({
      data: {
        email: email("parent", p + 1), password: hash,
        name: `${PARENT_FIRST[p % PARENT_FIRST.length]} ${last}`, role: "PARENT", schoolId: sid,
      },
    });
    parents.push(await prisma.parent.create({
      data: { schoolId: sid, userId: u.id, phone: `+216 ${20 + pick(79)} ${100 + pick(899)} ${100 + pick(899)}` },
    }));
  }

  // Élèves
  const students: { id: number; parentId: number; ability: number }[] = [];
  let i = 0;
  for (let ci = 0; ci < cfg.classes.length; ci++) {
    const c = cfg.classes[ci];
    for (let k = 0; k < c.count; k++) {
      const p = i % parentCount;
      const last = LAST[(p + cfg.nameOffset) % LAST.length];
      const first = FIRST[(i + cfg.nameOffset) % FIRST.length];
      const u = await prisma.user.create({
        data: { email: email("eleve", i + 1), password: hash, name: `${first} ${last}`, role: "STUDENT", schoolId: sid },
      });
      const s = await prisma.student.create({
        data: {
          schoolId: sid, userId: u.id, matricule: `${upperCode}-${String(i + 1).padStart(4, "0")}`,
          firstName: first, lastName: last,
          birthDate: new Date(Date.UTC(2021 - c.levelNumber, pick(12), 1 + pick(27))),
          classId: classes[ci].id, parentId: parents[p].id,
        },
      });
      students.push({ id: s.id, parentId: parents[p].id, ability: 9 + rand() * 8 });
      i++;
    }
  }

  // Notes du 1er trimestre (saisies par les enseignants)
  const gradeRows = [];
  for (const s of students) {
    for (const sub of subjects) {
      const t = teacherFor(sub.name);
      for (const d of ["2026-10-14", "2026-11-18"]) {
        gradeRows.push({
          schoolId: sid, studentId: s.id, subjectId: sub.id, teacherId: t.id,
          value: clamp(Math.round((s.ability + (rand() - 0.5) * 5) * 2) / 2, 2, 20),
          trimester: "T1", date: new Date(`${d}T10:00:00Z`), createdBy: t.id,
        });
      }
    }
  }
  await prisma.grade.createMany({ data: gradeRows });

  // Absences / retards
  const attRows = [];
  for (const s of students) {
    for (let n = 0; n < 6; n++) {
      const r = rand();
      const status = r < 0.6 ? "PRESENT" : r < 0.75 ? "ABSENT_JUSTIFIE" : r < 0.9 ? "ABSENT_NON_JUSTIFIE" : "RETARD";
      attRows.push({
        schoolId: sid, studentId: s.id, teacherId: teachers[0].id,
        date: between("2026-10-01", "2026-11-28"), status,
        reason: status === "ABSENT_JUSTIFIE" ? "Certificat médical" : null, createdBy: teachers[0].id,
      });
    }
  }
  await prisma.attendance.createMany({ data: attRows });

  // Paiements
  let receipt = 1;
  const nextReceipt = () => `${upperCode}-2026-${String(receipt++).padStart(4, "0")}`;
  const payRows = [];
  for (const s of students) {
    const base = { schoolId: sid, studentId: s.id, parentId: s.parentId };

    // Scolarité trimestre 1
    let r = rand();
    if (r < 0.8) payRows.push({ ...base, amount: cfg.fee, paidAmount: cfg.fee, type: "SCOLARITE", status: "PAYE", dueDate: new Date("2026-09-15"), receiptNumber: nextReceipt(), paidAt: between("2026-08-25", "2026-10-10") });
    else if (r < 0.9) payRows.push({ ...base, amount: cfg.fee, paidAmount: 200, type: "SCOLARITE", status: "PARTIEL", dueDate: new Date("2026-09-15"), receiptNumber: nextReceipt(), paidAt: between("2026-10-01", "2026-10-20") });
    else payRows.push({ ...base, amount: cfg.fee, paidAmount: 0, type: "SCOLARITE", status: "IMPAYE", dueDate: new Date("2026-09-15"), receiptNumber: nextReceipt(), paidAt: null });

    // Scolarité trimestre 2
    r = rand();
    if (r < 0.35) payRows.push({ ...base, amount: cfg.fee, paidAmount: cfg.fee, type: "SCOLARITE", status: "PAYE", dueDate: new Date("2026-12-15"), receiptNumber: nextReceipt(), paidAt: between("2026-11-15", "2026-12-01") });
    else if (r < 0.45) payRows.push({ ...base, amount: cfg.fee, paidAmount: 200, type: "SCOLARITE", status: "PARTIEL", dueDate: new Date("2026-12-15"), receiptNumber: nextReceipt(), paidAt: between("2026-11-20", "2026-12-01") });
    else payRows.push({ ...base, amount: cfg.fee, paidAmount: 0, type: "SCOLARITE", status: "IMPAYE", dueDate: new Date("2026-12-15"), receiptNumber: nextReceipt(), paidAt: null });

    // Cantine mensuelle (70 % des élèves)
    if (rand() < 0.7) {
      for (const m of ["09", "10", "11"]) {
        const due = new Date(`2026-${m}-05`);
        payRows.push({ ...base, amount: 60, paidAmount: 60, type: "CANTINE", status: "PAYE", dueDate: due, receiptNumber: nextReceipt(), paidAt: new Date(+due + pick(10) * 86400000) });
      }
    }
  }
  await prisma.payment.createMany({ data: payRows });

  console.log(`  ${cfg.name} : ${classes.length} classes, ${students.length} élèves, ${gradeRows.length} notes, ${payRows.length} paiements`);
}

async function main() {
  console.log("Réinitialisation des données…");
  await prisma.auditLog.deleteMany();
  await prisma.calendarEvent.deleteMany();
  await prisma.announcement.deleteMany();
  await prisma.payment.deleteMany();
  await prisma.homework.deleteMany();
  await prisma.grade.deleteMany();
  await prisma.control.deleteMany();
  await prisma.attendance.deleteMany();
  await prisma.schedule.deleteMany();
  await prisma.teacherAssignment.deleteMany();
  await prisma.student.deleteMany();
  await prisma.parent.deleteMany();
  await prisma.teacher.deleteMany();
  await prisma.schoolClass.deleteMany();
  await prisma.subject.deleteMany();
  await prisma.user.deleteMany();
  await prisma.school.deleteMany();

  const hash = bcrypt.hashSync(PASSWORD, 10);

  await prisma.user.create({
    data: { email: "super@admin.com", password: hash, name: "Super Admin", role: "SUPER_ADMIN", schoolId: null },
  });

  console.log("Écoles :");
  await seedSchool({
    code: "a", domain: "ecolea.com", name: "École A — Abou Kacem Chebbi", adminName: "Karima Ben Amor",
    status: "active", plan: "standard", subscriptionEnd: new Date("2027-08-31"), seed: 11, nameOffset: 0, fee: 450,
    teachers: [
      { name: "Sami Ben Youssef", subjects: ["Mathématiques", "Sciences"] },
      { name: "Hanen Belhaj", subjects: ["Français", "Arabe", "Anglais"] },
    ],
    classes: [
      { name: "1ère A", level: "1ère année", levelNumber: 1, capacity: 8, count: 8 },
      { name: "2ème A", level: "2ème année", levelNumber: 2, capacity: 8, count: 7 },
      { name: "3ème A", level: "3ème année", levelNumber: 3, capacity: 7, count: 6 },
      { name: "4ème A", level: "4ème année", levelNumber: 4, capacity: 6, count: 5 },
      { name: "5ème A", level: "5ème année", levelNumber: 5, capacity: 10, count: 4 },
    ],
  }, hash);

  await seedSchool({
    code: "b", domain: "ecoleb.com", name: "École B — Ibn Khaldoun", adminName: "Riadh Cherif",
    status: "trial", plan: "basic", subscriptionEnd: new Date("2026-12-31"), seed: 29, nameOffset: 7, fee: 380,
    teachers: [
      { name: "Mourad Gasmi", subjects: ["Mathématiques", "Sciences", "Anglais"] },
      { name: "Wafa Rezgui", subjects: ["Français", "Arabe"] },
    ],
    classes: [
      { name: "1ère B", level: "1ère année", levelNumber: 1, capacity: 12, count: 3 },
      { name: "2ème B", level: "2ème année", levelNumber: 2, capacity: 12, count: 3 },
    ],
  }, hash);

  console.log(`Terminé. Mot de passe de tous les comptes : ${PASSWORD}`);
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
