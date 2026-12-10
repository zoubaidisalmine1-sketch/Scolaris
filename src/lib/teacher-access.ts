import type { ScopedDb } from "./scoped-db";

/** Classes de l'enseignant : celles où il enseigne + celles dont il est l'enseignant principal. */
export async function teacherClassIds(db: ScopedDb, teacherId: number) {
  const [assigned, main] = await Promise.all([
    db.teacherAssignment.findMany({ where: { teacherId }, select: { classId: true } }),
    db.schoolClass.findMany({ where: { mainTeacherId: teacherId }, select: { id: true } }),
  ]);
  return Array.from(new Set([...assigned.map((a) => a.classId), ...main.map((c) => c.id)]));
}

export const DAYS = [
  { value: 1, label: "Lundi" },
  { value: 2, label: "Mardi" },
  { value: 3, label: "Mercredi" },
  { value: 4, label: "Jeudi" },
  { value: 5, label: "Vendredi" },
  { value: 6, label: "Samedi" },
];
