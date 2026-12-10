import Link from "next/link";
import { notFound } from "next/navigation";
import type { Prisma } from "@prisma/client";
import { requireSession } from "@/lib/session";
import { scopedDb } from "@/lib/scoped-db";
import { studentScope } from "@/lib/student-access";
import { formatDate } from "@/lib/format";
import { TRIMESTERS } from "@/lib/trimester";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Select } from "@/components/ui/select";
import { PageHeading } from "@/components/common/page-heading";
import { Table, Th, Td, EmptyRow } from "@/components/common/table";
import { Pagination } from "@/components/common/pagination";
import { EvalTypeBadge } from "@/components/grades/badges";

export const dynamic = "force-dynamic";
const PAGE_SIZE = 15;

export default async function ControlesPage({ searchParams }: { searchParams: { classe?: string; t?: string; page?: string } }) {
  const user = await requireSession();
  if (user.schoolId == null || user.role === "SUPER_ADMIN") notFound();
  const db = scopedDb(user.schoolId);
  const isTeacher = user.role === "TEACHER";

  // Périmètre : Admin = son école (lecture) ; Enseignant = SES évaluations ; Parent / Élève = la classe de leurs enfants / de l'élève.
  let scopeWhere: Prisma.ControlWhereInput = {};
  let classOptions: { id: number; name: string }[] = [];
  let teacherId = -1;

  if (user.role === "ADMIN") {
    classOptions = await db.schoolClass.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } });
  } else if (isTeacher) {
    const teacher = await db.teacher.findFirst({ where: { userId: Number(user.id) } });
    teacherId = teacher?.id ?? -1;
    scopeWhere = { teacherId };
    const mine = await db.teacherAssignment.findMany({ where: { teacherId }, include: { schoolClass: true } });
    classOptions = Array.from(new Map(mine.map((a) => [a.classId, a.schoolClass.name])), ([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name));
  } else {
    const scope = await studentScope(user, db);
    if (!scope) notFound();
    const kids = await db.student.findMany({ where: scope, select: { classId: true } });
    scopeWhere = { classId: { in: kids.flatMap((k) => (k.classId ? [k.classId] : [])) } };
  }

  const classe = Number(searchParams.classe) || undefined;
  const t = TRIMESTERS.some((x) => x.value === searchParams.t) ? searchParams.t : undefined;
  const page = Math.max(1, parseInt(searchParams.page ?? "1", 10) || 1);
  const where: Prisma.ControlWhereInput = { AND: [scopeWhere, classe ? { classId: classe } : {}, t ? { trimester: t } : {}] };

  const [total, controls, sizes] = await Promise.all([
    db.control.count({ where }),
    db.control.findMany({
      where, orderBy: [{ date: "desc" }, { id: "desc" }], skip: (page - 1) * PAGE_SIZE, take: PAGE_SIZE,
      include: { schoolClass: true, subject: true, teacher: { include: { user: true } }, _count: { select: { grades: true } } },
    }),
    db.student.groupBy({ by: ["classId"], where: { status: "ACTIF" }, _count: { _all: true } }),
  ]);
  const sizeByClass = new Map(sizes.map((s) => [s.classId, s._count._all]));
  const now = new Date();

  const params: Record<string, string> = {};
  if (classe) params.classe = String(classe);
  if (t) params.t = t;

  return (
    <>
      <PageHeading
        title="Contrôles et évaluations"
        subtitle={
          isTeacher ? "Planifiez vos contrôles, devoirs, oraux et TP, puis saisissez les notes."
          : user.role === "ADMIN" ? "Consultation en lecture seule : les évaluations sont créées par les enseignants."
          : "Les évaluations de la classe."
        }
        actions={isTeacher && <Link href="/controles/nouveau" className={buttonVariants()}>Nouvelle évaluation</Link>}
      />

      <Card>
        <CardContent>
          {classOptions.length > 0 && (
            <form method="get" className="mb-5 flex flex-wrap items-end gap-3">
              <div className="w-44">
                <label htmlFor="classe" className="mb-1.5 block text-sm font-medium">Classe</label>
                <Select id="classe" name="classe" defaultValue={classe ? String(classe) : ""}>
                  <option value="">Toutes</option>
                  {classOptions.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </Select>
              </div>
              <div className="w-48">
                <label htmlFor="t" className="mb-1.5 block text-sm font-medium">Trimestre</label>
                <Select id="t" name="t" defaultValue={t ?? ""}>
                  <option value="">Tous</option>
                  {TRIMESTERS.map((x) => <option key={x.value} value={x.value}>{x.label}</option>)}
                </Select>
              </div>
              <Button type="submit" variant="outline">Filtrer</Button>
              {(classe || t) && <Link href="/controles" className={buttonVariants({ variant: "ghost" })}>Réinitialiser</Link>}
            </form>
          )}

          <Table>
            <thead>
              <tr>
                <Th>Date</Th><Th>Évaluation</Th><Th>Type</Th><Th>Classe</Th><Th>Matière</Th><Th>Coef.</Th><Th>Durée</Th>
                {user.role !== "PARENT" && user.role !== "STUDENT" && <Th>Notes saisies</Th>}
                {user.role === "ADMIN" && <Th>Enseignant</Th>}
                {isTeacher && <Th><span className="sr-only">Actions</span></Th>}
              </tr>
            </thead>
            <tbody>
              {controls.length === 0 ? (
                <EmptyRow colSpan={10}>Aucune évaluation.</EmptyRow>
              ) : (
                controls.map((c) => (
                  <tr key={c.id}>
                    <Td className="whitespace-nowrap">{formatDate(c.date)}</Td>
                    <Td className="font-medium">{c.title}</Td>
                    <Td><EvalTypeBadge type={c.type} /></Td>
                    <Td>{c.schoolClass.name}</Td>
                    <Td>{c.subject.name}</Td>
                    <Td className="tabular-nums">{String(c.coefficient).replace(".", ",")}</Td>
                    <Td className="tabular-nums">{c.durationMin} min</Td>
                    {user.role !== "PARENT" && user.role !== "STUDENT" && (
                      <Td className="tabular-nums">{c._count.grades} / {sizeByClass.get(c.classId) ?? 0}</Td>
                    )}
                    {user.role === "ADMIN" && <Td>{c.teacher.user.name}</Td>}
                    {isTeacher && (
                      <Td>
                        <div className="flex justify-end gap-2">
                          {c.date <= now && (
                            <Link href={`/notes?cours=${c.classId}-${c.subjectId}&eval=${c.id}`} className={buttonVariants({ size: "sm" })}>Saisir les notes</Link>
                          )}
                          <Link href={`/controles/${c.id}/modifier`} className={buttonVariants({ variant: "outline", size: "sm" })}>Modifier</Link>
                        </div>
                      </Td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </Table>
          <Pagination page={page} pages={Math.ceil(total / PAGE_SIZE)} basePath="/controles" params={params} />
        </CardContent>
      </Card>
    </>
  );
}
