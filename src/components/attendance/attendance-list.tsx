import Link from "next/link";
import { notFound } from "next/navigation";
import type { Prisma } from "@prisma/client";
import { scopedDb } from "@/lib/scoped-db";
import { studentScope } from "@/lib/student-access";
import { formatDate, formatDateTime } from "@/lib/format";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Table, Th, Td, EmptyRow } from "@/components/common/table";
import { Pagination } from "@/components/common/pagination";
import { AttendanceBadge } from "./badges";

const PAGE_SIZE = 15;
const ABSENT = ["ABSENT_JUSTIFIE", "ABSENT_NON_JUSTIFIE"];

type SessionUser = { id: string; role: string; schoolId: number | null };
type Params = { q?: string; classe?: string; eleve?: string; statut?: string; du?: string; au?: string; page?: string };

const isDay = (v?: string) => !!v && /^\d{4}-\d{2}-\d{2}$/.test(v);

/**
 * Consultation (lecture seule) des absences ou des retards.
 * Périmètre : Admin = son école ; Enseignant = ses saisies ; Parent = ses enfants ; Élève = lui-même.
 */
export async function AttendanceList({
  user, mode, searchParams, basePath,
}: { user: SessionUser; mode: "ABSENCES" | "RETARDS"; searchParams: Params; basePath: string }) {
  if (user.schoolId == null || user.role === "SUPER_ADMIN") notFound(); // le Super Admin ne voit pas ces données
  const db = scopedDb(user.schoolId);

  // ---- périmètre selon le rôle
  let scopeWhere: Prisma.AttendanceWhereInput = {};
  let children: { id: number; name: string }[] = [];
  let classOptions: { id: number; name: string }[] = [];

  if (user.role === "ADMIN") {
    classOptions = await db.schoolClass.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } });
  } else if (user.role === "TEACHER") {
    const teacher = await db.teacher.findFirst({ where: { userId: Number(user.id) } });
    scopeWhere = { teacherId: teacher?.id ?? -1 };
    const assigned = await db.teacherAssignment.findMany({
      where: { teacherId: teacher?.id ?? -1 }, include: { schoolClass: true }, orderBy: { classId: "asc" },
    });
    const seen = new Map(assigned.map((a) => [a.classId, a.schoolClass.name]));
    classOptions = Array.from(seen, ([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name));
  } else {
    const scope = await studentScope(user, db);
    if (!scope) notFound();
    scopeWhere = { student: scope };
    if (user.role === "PARENT") {
      const kids = await db.student.findMany({ where: scope, select: { id: true, firstName: true, lastName: true } });
      children = kids.map((k) => ({ id: k.id, name: `${k.firstName} ${k.lastName}` }));
    }
  }

  // ---- filtres
  const q = (searchParams.q ?? "").trim();
  const classe = Number(searchParams.classe) || undefined;
  const eleve = Number(searchParams.eleve) || undefined;
  const statut = ABSENT.includes(searchParams.statut ?? "") ? searchParams.statut : undefined;
  const du = isDay(searchParams.du) ? searchParams.du : undefined;
  const au = isDay(searchParams.au) ? searchParams.au : undefined;
  const page = Math.max(1, parseInt(searchParams.page ?? "1", 10) || 1);

  const where: Prisma.AttendanceWhereInput = {
    AND: [
      scopeWhere,
      mode === "RETARDS" ? { status: "RETARD" } : { status: statut ?? { in: ABSENT } },
      classe ? { classId: classe } : {},
      eleve ? { studentId: eleve } : {},
      q ? { student: { OR: [{ firstName: { contains: q } }, { lastName: { contains: q } }, { matricule: { contains: q } }] } } : {},
      du || au
        ? { date: { ...(du ? { gte: new Date(`${du}T00:00:00.000Z`) } : {}), ...(au ? { lte: new Date(`${au}T23:59:59.999Z`) } : {}) } }
        : {},
    ],
  };

  const [total, rows] = await Promise.all([
    db.attendance.count({ where }),
    db.attendance.findMany({
      where,
      orderBy: [{ date: "desc" }, { id: "desc" }],
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      include: { student: true, schoolClass: true, subject: true, teacher: { include: { user: true } } },
    }),
  ]);

  // ---- cumul des retards par élève
  let cumul: { id: number; name: string; className: string; count: number; minutes: number }[] = [];
  if (mode === "RETARDS") {
    const grouped = await db.attendance.groupBy({
      by: ["studentId"],
      where,
      _count: { _all: true },
      _sum: { lateMinutes: true },
      orderBy: { _count: { studentId: "desc" } },
      take: 15,
    });
    const students = await db.student.findMany({
      where: { id: { in: grouped.map((g) => g.studentId) } },
      include: { schoolClass: true },
    });
    const byId = new Map(students.map((s) => [s.id, s]));
    cumul = grouped.map((g) => {
      const s = byId.get(g.studentId);
      return {
        id: g.studentId,
        name: s ? `${s.lastName} ${s.firstName}` : "—",
        className: s?.schoolClass?.name ?? "—",
        count: g._count._all,
        minutes: g._sum.lateMinutes ?? 0,
      };
    });
  }

  const params: Record<string, string> = {};
  if (q) params.q = q;
  if (classe) params.classe = String(classe);
  if (eleve) params.eleve = String(eleve);
  if (statut) params.statut = statut;
  if (du) params.du = du;
  if (au) params.au = au;
  const filtered = Object.keys(params).length > 0;

  const noun = mode === "RETARDS" ? "retard" : "absence";

  return (
    <>
      {user.role === "ADMIN" && (
        <p className="mb-4 text-sm text-muted-foreground">
          Consultation en lecture seule : les {mode === "RETARDS" ? "retards sont saisis" : "absences sont saisies"} par les enseignants lors de l’appel.
        </p>
      )}

      {mode === "RETARDS" && (
        <Card className="mb-4">
          <CardHeader>
            <div>
              <CardTitle>Cumul des retards par élève</CardTitle>
              <CardDescription>Nombre de retards et total de minutes sur la période filtrée.</CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <Table>
              <thead><tr><Th>Élève</Th><Th>Classe</Th><Th>Retards</Th><Th>Total de minutes</Th></tr></thead>
              <tbody>
                {cumul.length === 0 ? (
                  <EmptyRow colSpan={4}>Aucun retard enregistré.</EmptyRow>
                ) : (
                  cumul.map((c) => (
                    <tr key={c.id}>
                      <Td className="font-medium"><Link href={`/eleves/${c.id}`} className="hover:underline">{c.name}</Link></Td>
                      <Td>{c.className}</Td>
                      <Td className="tabular-nums">{c.count}</Td>
                      <Td className="tabular-nums">{c.minutes} min</Td>
                    </tr>
                  ))
                )}
              </tbody>
            </Table>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardContent>
          <form method="get" className="mb-5 flex flex-wrap items-end gap-3">
            {user.role !== "STUDENT" && user.role !== "PARENT" && (
              <div className="min-w-[180px] flex-1">
                <label htmlFor="q" className="mb-1.5 block text-sm font-medium">Recherche</label>
                <Input id="q" name="q" defaultValue={q} placeholder="Nom, prénom ou matricule" />
              </div>
            )}
            {classOptions.length > 0 && (
              <div className="w-40">
                <label htmlFor="classe" className="mb-1.5 block text-sm font-medium">Classe</label>
                <Select id="classe" name="classe" defaultValue={classe ? String(classe) : ""}>
                  <option value="">Toutes</option>
                  {classOptions.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </Select>
              </div>
            )}
            {children.length > 1 && (
              <div className="w-48">
                <label htmlFor="eleve" className="mb-1.5 block text-sm font-medium">Enfant</label>
                <Select id="eleve" name="eleve" defaultValue={eleve ? String(eleve) : ""}>
                  <option value="">Tous mes enfants</option>
                  {children.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </Select>
              </div>
            )}
            {mode === "ABSENCES" && (
              <div className="w-44">
                <label htmlFor="statut" className="mb-1.5 block text-sm font-medium">Justification</label>
                <Select id="statut" name="statut" defaultValue={statut ?? ""}>
                  <option value="">Toutes</option>
                  <option value="ABSENT_JUSTIFIE">Justifiées</option>
                  <option value="ABSENT_NON_JUSTIFIE">Non justifiées</option>
                </Select>
              </div>
            )}
            <div className="w-40">
              <label htmlFor="du" className="mb-1.5 block text-sm font-medium">Du</label>
              <Input id="du" name="du" type="date" defaultValue={du ?? ""} />
            </div>
            <div className="w-40">
              <label htmlFor="au" className="mb-1.5 block text-sm font-medium">Au</label>
              <Input id="au" name="au" type="date" defaultValue={au ?? ""} />
            </div>
            <Button type="submit" variant="outline">Filtrer</Button>
            {filtered && <Link href={basePath} className={buttonVariants({ variant: "ghost" })}>Réinitialiser</Link>}
          </form>

          <Table>
            <thead>
              <tr>
                <Th>Date</Th><Th>Élève</Th><Th>Classe</Th><Th>Matière</Th>
                <Th>{mode === "RETARDS" ? "Durée" : "Statut"}</Th><Th>Motif</Th><Th>Saisi par</Th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <EmptyRow colSpan={7}>{filtered ? `Aucun(e) ${noun} ne correspond à ces critères.` : `Aucun(e) ${noun} enregistré(e).`}</EmptyRow>
              ) : (
                rows.map((a) => (
                  <tr key={a.id}>
                    <Td className="whitespace-nowrap">{formatDate(a.date)}</Td>
                    <Td className="font-medium">{a.student.lastName} {a.student.firstName}</Td>
                    <Td>{a.schoolClass?.name ?? "—"}</Td>
                    <Td>{a.subject?.name ?? "—"}</Td>
                    <Td>{mode === "RETARDS" ? <span className="tabular-nums">{a.lateMinutes ?? "—"} min</span> : <AttendanceBadge status={a.status} />}</Td>
                    <Td className="max-w-[220px] text-muted-foreground">{a.reason ?? "—"}</Td>
                    <Td>
                      <p>{a.teacher.user.name}</p>
                      <p className="text-xs text-muted-foreground">{formatDateTime(a.createdAt)}</p>
                    </Td>
                  </tr>
                ))
              )}
            </tbody>
          </Table>
          <Pagination page={page} pages={Math.ceil(total / PAGE_SIZE)} basePath={basePath} params={params} />
        </CardContent>
      </Card>
    </>
  );
}
