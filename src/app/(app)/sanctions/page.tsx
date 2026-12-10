import Link from "next/link";
import { notFound } from "next/navigation";
import type { Prisma } from "@prisma/client";
import { requireSession } from "@/lib/session";
import { scopedDb } from "@/lib/scoped-db";
import { studentScope } from "@/lib/student-access";
import { formatDate, formatDateTime } from "@/lib/format";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { PageHeading } from "@/components/common/page-heading";
import { Table, Th, Td, EmptyRow } from "@/components/common/table";
import { Pagination } from "@/components/common/pagination";
import { SanctionBadge } from "@/components/attendance/badges";

export const dynamic = "force-dynamic";
const PAGE_SIZE = 15;
const TYPES = ["AVERTISSEMENT", "RETENUE", "EXCLUSION"];

export default async function SanctionsPage({ searchParams }: { searchParams: { q?: string; type?: string; page?: string } }) {
  const user = await requireSession();
  if (user.schoolId == null || user.role === "SUPER_ADMIN") notFound();
  const db = scopedDb(user.schoolId);

  // Périmètre : Admin = son école (lecture) ; Enseignant = ses sanctions ; Parent = ses enfants ; Élève = lui-même.
  let scopeWhere: Prisma.SanctionWhereInput = {};
  if (user.role === "TEACHER") {
    const teacher = await db.teacher.findFirst({ where: { userId: Number(user.id) } });
    scopeWhere = { teacherId: teacher?.id ?? -1 };
  } else if (user.role !== "ADMIN") {
    const scope = await studentScope(user, db);
    if (!scope) notFound();
    scopeWhere = { student: scope };
  }

  const q = (searchParams.q ?? "").trim();
  const type = TYPES.includes(searchParams.type ?? "") ? searchParams.type : undefined;
  const page = Math.max(1, parseInt(searchParams.page ?? "1", 10) || 1);
  const canFilterByName = user.role === "ADMIN" || user.role === "TEACHER";

  const where: Prisma.SanctionWhereInput = {
    AND: [
      scopeWhere,
      type ? { type } : {},
      q ? { student: { OR: [{ firstName: { contains: q } }, { lastName: { contains: q } }, { matricule: { contains: q } }] } } : {},
    ],
  };

  const [total, sanctions] = await Promise.all([
    db.sanction.count({ where }),
    db.sanction.findMany({
      where,
      orderBy: [{ date: "desc" }, { id: "desc" }],
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      include: { student: { include: { schoolClass: true } }, teacher: { include: { user: true } } },
    }),
  ]);

  const params: Record<string, string> = {};
  if (q) params.q = q;
  if (type) params.type = type;

  return (
    <>
      <PageHeading
        title="Sanctions"
        subtitle={
          user.role === "ADMIN" ? "Consultation en lecture seule : les sanctions sont saisies par les enseignants."
          : user.role === "PARENT" ? "Les sanctions concernant vos enfants."
          : user.role === "STUDENT" ? "Vos sanctions."
          : "Avertissements, retenues et exclusions que vous avez prononcés."
        }
        actions={user.role === "TEACHER" && <Link href="/sanctions/nouvelle" className={buttonVariants()}>Nouvelle sanction</Link>}
      />

      <Card>
        <CardContent>
          <form method="get" className="mb-5 flex flex-wrap items-end gap-3">
            {canFilterByName && (
              <div className="min-w-[200px] flex-1">
                <label htmlFor="q" className="mb-1.5 block text-sm font-medium">Recherche</label>
                <Input id="q" name="q" defaultValue={q} placeholder="Nom, prénom ou matricule" />
              </div>
            )}
            <div className="w-48">
              <label htmlFor="type" className="mb-1.5 block text-sm font-medium">Type</label>
              <Select id="type" name="type" defaultValue={type ?? ""}>
                <option value="">Tous</option>
                <option value="AVERTISSEMENT">Avertissement</option>
                <option value="RETENUE">Retenue</option>
                <option value="EXCLUSION">Exclusion</option>
              </Select>
            </div>
            <Button type="submit" variant="outline">Filtrer</Button>
            {(q || type) && <Link href="/sanctions" className={buttonVariants({ variant: "ghost" })}>Réinitialiser</Link>}
          </form>

          <Table>
            <thead>
              <tr><Th>Date</Th><Th>Élève</Th><Th>Classe</Th><Th>Type</Th><Th>Motif</Th><Th>Enseignant</Th></tr>
            </thead>
            <tbody>
              {sanctions.length === 0 ? (
                <EmptyRow colSpan={6}>{q || type ? "Aucune sanction ne correspond à ces critères." : "Aucune sanction enregistrée."}</EmptyRow>
              ) : (
                sanctions.map((s) => (
                  <tr key={s.id}>
                    <Td className="whitespace-nowrap">{formatDate(s.date)}</Td>
                    <Td className="font-medium">{s.student.lastName} {s.student.firstName}</Td>
                    <Td>{s.student.schoolClass?.name ?? "—"}</Td>
                    <Td><SanctionBadge type={s.type} /></Td>
                    <Td className="max-w-[280px]">{s.reason}</Td>
                    <Td>
                      <p>{s.teacher.user.name}</p>
                      <p className="text-xs text-muted-foreground">Saisie le {formatDateTime(s.createdAt)}</p>
                    </Td>
                  </tr>
                ))
              )}
            </tbody>
          </Table>
          <Pagination page={page} pages={Math.ceil(total / PAGE_SIZE)} basePath="/sanctions" params={params} />
        </CardContent>
      </Card>
    </>
  );
}
