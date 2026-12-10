import Link from "next/link";
import { notFound } from "next/navigation";
import { scopedDb } from "@/lib/scoped-db";
import { computeReport, fmtNote, type SubjectInfo } from "@/lib/grades";
import { parseTrimester, schoolYearBounds, TRIMESTERS } from "@/lib/trimester";
import { currentSchoolYear } from "@/lib/school-year";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Select } from "@/components/ui/select";
import { Table, Th, Td, EmptyRow } from "@/components/common/table";
import { Note } from "./badges";

type SessionUser = { id: string; role: string; schoolId: number | null };

/**
 * Synthèse d'une classe : moyennes par matière, moyenne générale, moyenne de classe, classement.
 * Lecture seule. Admin : toutes les matières. Enseignant : uniquement SES matières dans SES classes.
 */
export async function ClassReport({
  user, searchParams, basePath,
}: { user: SessionUser; searchParams: { classe?: string; t?: string }; basePath: string }) {
  if (user.schoolId == null || (user.role !== "ADMIN" && user.role !== "TEACHER")) notFound();
  const db = scopedDb(user.schoolId);
  const isTeacher = user.role === "TEACHER";

  let classOptions: { id: number; name: string }[] = [];
  let allowed: Map<number, Set<number>> | null = null;

  if (isTeacher) {
    const teacher = await db.teacher.findFirst({ where: { userId: Number(user.id) } });
    const mine = await db.teacherAssignment.findMany({ where: { teacherId: teacher?.id ?? -1 }, include: { schoolClass: true } });
    allowed = new Map();
    for (const a of mine) {
      allowed.set(a.classId, (allowed.get(a.classId) ?? new Set()).add(a.subjectId));
    }
    classOptions = Array.from(new Map(mine.map((a) => [a.classId, a.schoolClass.name])), ([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name));
  } else {
    classOptions = await db.schoolClass.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } });
  }

  const classId = classOptions.find((c) => c.id === Number(searchParams.classe))?.id ?? classOptions[0]?.id;
  const trimester = parseTrimester(searchParams.t);

  const filterForm = (
    <form method="get" className="mb-5 flex flex-wrap items-end gap-3">
      {isTeacher && <input type="hidden" name="vue" value="synthese" />}
      <div className="w-44">
        <label htmlFor="classe" className="mb-1.5 block text-sm font-medium">Classe</label>
        <Select id="classe" name="classe" defaultValue={classId ? String(classId) : ""}>
          {classOptions.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </Select>
      </div>
      <div className="w-48">
        <label htmlFor="t" className="mb-1.5 block text-sm font-medium">Trimestre</label>
        <Select id="t" name="t" defaultValue={trimester}>
          {TRIMESTERS.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
        </Select>
      </div>
      <Button type="submit" variant="outline">Afficher</Button>
    </form>
  );

  if (!classId) {
    return <Card><CardContent><p className="py-8 text-center text-sm text-muted-foreground">Aucune classe disponible.</p></CardContent></Card>;
  }

  const assignments = await db.teacherAssignment.findMany({ where: { classId }, include: { subject: true }, orderBy: { subjectId: "asc" } });
  const subjects: SubjectInfo[] = [];
  for (const a of assignments) {
    if (subjects.some((s) => s.id === a.subjectId)) continue;
    if (allowed && !allowed.get(classId)?.has(a.subjectId)) continue; // l'enseignant ne voit que ses matières
    subjects.push({ id: a.subjectId, name: a.subject.name, coefficient: a.subject.coefficient });
  }

  const students = await db.student.findMany({
    where: { classId }, orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
    select: { id: true, firstName: true, lastName: true },
  });

  const grades = await db.grade.findMany({
    where: {
      studentId: { in: students.map((s) => s.id) }, subjectId: { in: subjects.map((s) => s.id) },
      trimester, date: schoolYearBounds(currentSchoolYear()),
    },
    include: { control: true },
  });

  const report = computeReport({
    studentIds: students.map((s) => s.id), subjects,
    grades: grades.map((g) => ({ studentId: g.studentId, subjectId: g.subjectId, value: g.value, weight: g.control?.coefficient ?? 1 })),
  });

  const byId = new Map(students.map((s) => [s.id, s]));
  const rows = [...report.rows].sort((a, b) => (a.rank ?? 999) - (b.rank ?? 999) || (byId.get(a.studentId)!.lastName).localeCompare(byId.get(b.studentId)!.lastName));
  const generalLabel = isTeacher ? "Moyenne de mes matières" : "Moyenne générale";
  const colSpan = subjects.length + 4;

  return (
    <>
      {isTeacher && (
        <p className="mb-4 text-sm text-muted-foreground">
          Vous voyez uniquement les matières que vous enseignez ; le classement porte sur ces matières.
        </p>
      )}
      <Card>
        <CardContent>
          {filterForm}
          <Table>
            <thead>
              <tr>
                <Th>Rang</Th><Th>Élève</Th>
                {subjects.map((s) => <Th key={s.id}>{s.name} <span className="font-normal">(coef. {String(s.coefficient).replace(".", ",")})</span></Th>)}
                <Th>{generalLabel}</Th>
                {!isTeacher && <Th><span className="sr-only">Bulletin</span></Th>}
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <EmptyRow colSpan={colSpan}>Aucun élève dans cette classe.</EmptyRow>
              ) : (
                rows.map((r) => {
                  const s = byId.get(r.studentId)!;
                  return (
                    <tr key={r.studentId}>
                      <Td className="tabular-nums">{r.rank ?? "—"}</Td>
                      <Td className="font-medium">{s.lastName} {s.firstName}</Td>
                      {subjects.map((sub) => <Td key={sub.id}><Note value={r.subjectAvgs[sub.id]} /></Td>)}
                      <Td className="font-semibold"><Note value={r.general} /></Td>
                      {!isTeacher && (
                        <Td className="text-right">
                          <Link href={`/bulletins/${r.studentId}?t=${trimester}`} className={buttonVariants({ variant: "outline", size: "sm" })}>Bulletin</Link>
                        </Td>
                      )}
                    </tr>
                  );
                })
              )}
              {rows.length > 0 && (
                <tr className="bg-muted/60">
                  <Td className="font-medium" colSpan={2}>Moyenne de la classe</Td>
                  {subjects.map((sub) => <Td key={sub.id} className="font-medium">{fmtNote(report.classSubjectAvgs[sub.id])}</Td>)}
                  <Td className="font-semibold">{fmtNote(report.classGeneral)}</Td>
                  {!isTeacher && <Td />}
                </tr>
              )}
            </tbody>
          </Table>
          <p className="mt-3 text-xs text-muted-foreground">
            Toutes les notes sont sur 20. Moyennes pondérées par les coefficients ; {report.rankedCount} élève(s) classé(s).
          </p>
        </CardContent>
      </Card>
    </>
  );
}
