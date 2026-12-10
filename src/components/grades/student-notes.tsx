import Link from "next/link";
import { notFound } from "next/navigation";
import { scopedDb } from "@/lib/scoped-db";
import { studentScope } from "@/lib/student-access";
import { buildBulletin } from "@/lib/bulletin";
import { fmtNote } from "@/lib/grades";
import { parseTrimester, schoolYearBounds, TRIMESTERS } from "@/lib/trimester";
import { currentSchoolYear } from "@/lib/school-year";
import { formatDate } from "@/lib/format";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Select } from "@/components/ui/select";
import { Table, Th, Td, EmptyRow } from "@/components/common/table";
import { EvalTypeBadge, Note } from "./badges";

type SessionUser = { id: string; role: string; schoolId: number | null; schoolName: string | null };

/** Notes d'un élève (lui-même) ou de l'un des enfants d'un parent. Lecture seule. */
export async function StudentNotes({ user, searchParams }: { user: SessionUser; searchParams: { eleve?: string; t?: string } }) {
  if (user.schoolId == null || (user.role !== "PARENT" && user.role !== "STUDENT")) notFound();
  const db = scopedDb(user.schoolId);

  const scope = await studentScope(user, db);
  if (!scope) notFound();
  const kids = await db.student.findMany({ where: scope, orderBy: [{ lastName: "asc" }, { firstName: "asc" }] });
  const kid = kids.find((k) => k.id === Number(searchParams.eleve)) ?? kids[0];
  if (!kid) {
    return <Card><CardContent><p className="py-8 text-center text-sm text-muted-foreground">Aucun élève à afficher.</p></CardContent></Card>;
  }

  const trimester = parseTrimester(searchParams.t);
  const bulletin = kid.classId ? await buildBulletin(db, user.schoolName ?? "", kid.id, trimester) : null;

  const grades = await db.grade.findMany({
    where: { studentId: kid.id, trimester, date: schoolYearBounds(currentSchoolYear()) },
    include: { control: true, subject: true },
    orderBy: { date: "asc" },
  });

  return (
    <>
      <Card className="mb-4">
        <CardContent>
          <form method="get" className="flex flex-wrap items-end gap-3">
            {kids.length > 1 && (
              <div className="w-52">
                <label htmlFor="eleve" className="mb-1.5 block text-sm font-medium">Enfant</label>
                <Select id="eleve" name="eleve" defaultValue={String(kid.id)}>
                  {kids.map((k) => <option key={k.id} value={k.id}>{k.firstName} {k.lastName}</option>)}
                </Select>
              </div>
            )}
            <div className="w-48">
              <label htmlFor="t" className="mb-1.5 block text-sm font-medium">Trimestre</label>
              <Select id="t" name="t" defaultValue={trimester}>
                {TRIMESTERS.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
              </Select>
            </div>
            <Button type="submit" variant="outline">Afficher</Button>
            {bulletin && <Link href={`/bulletins/${kid.id}?t=${trimester}`} className={buttonVariants()}>Voir le bulletin</Link>}
          </form>
        </CardContent>
      </Card>

      {bulletin && (
        <div className="mb-4 grid gap-4 sm:grid-cols-3">
          {[
            ["Moyenne générale", `${fmtNote(bulletin.general)} / 20`],
            ["Moyenne de la classe", `${fmtNote(bulletin.classGeneral)} / 20`],
            ["Rang", bulletin.rankText],
          ].map(([label, value]) => (
            <Card key={label}><CardContent>
              <p className="text-sm text-muted-foreground">{label}</p>
              <p className="mt-1 text-2xl font-semibold tabular-nums">{value}</p>
            </CardContent></Card>
          ))}
        </div>
      )}

      <Card>
        <CardContent>
          <Table>
            <thead>
              <tr><Th>Matière</Th><Th>Date</Th><Th>Évaluation</Th><Th>Type</Th><Th>Coef.</Th><Th>Note /20</Th></tr>
            </thead>
            <tbody>
              {grades.length === 0 ? (
                <EmptyRow colSpan={6}>Aucune note pour ce trimestre.</EmptyRow>
              ) : (
                grades.map((g) => (
                  <tr key={g.id}>
                    <Td className="font-medium">{g.subject.name}</Td>
                    <Td className="whitespace-nowrap">{formatDate(g.date)}</Td>
                    <Td>{g.control?.title ?? "—"}</Td>
                    <Td>{g.control ? <EvalTypeBadge type={g.control.type} /> : "—"}</Td>
                    <Td className="tabular-nums">{String(g.control?.coefficient ?? 1).replace(".", ",")}</Td>
                    <Td><Note value={g.value} /></Td>
                  </tr>
                ))
              )}
            </tbody>
          </Table>

          {bulletin && bulletin.subjects.length > 0 && (
            <>
              <h2 className="mb-2 mt-8 text-[15px] font-semibold">Moyennes par matière</h2>
              <Table>
                <thead><tr><Th>Matière</Th><Th>Coef.</Th><Th>Ma moyenne</Th><Th>Moyenne de la classe</Th></tr></thead>
                <tbody>
                  {bulletin.subjects.map((s) => (
                    <tr key={s.id}>
                      <Td className="font-medium">{s.name}</Td>
                      <Td className="tabular-nums">{String(s.coefficient).replace(".", ",")}</Td>
                      <Td className="font-medium"><Note value={s.average} /></Td>
                      <Td><Note value={s.classAverage} /></Td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </>
          )}
        </CardContent>
      </Card>
    </>
  );
}
