import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { requireAdmin } from "@/lib/guards";
import { currentSchoolYear, schoolYearOptions } from "@/lib/school-year";
import { formatDate } from "@/lib/format";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { PageHeading } from "@/components/common/page-heading";
import { Table, Th, Td, EmptyRow } from "@/components/common/table";
import { Pagination } from "@/components/common/pagination";
import { EnrollmentBadge } from "@/components/common/status";

export const dynamic = "force-dynamic";
const PAGE_SIZE = 15;
const STATUSES = ["INSCRIT", "EN_ATTENTE", "ANNULE"];

export default async function InscriptionsPage({
  searchParams,
}: { searchParams: { q?: string; annee?: string; classe?: string; statut?: string; page?: string } }) {
  const { db } = await requireAdmin();

  const years = schoolYearOptions();
  const annee = years.includes(searchParams.annee ?? "") ? searchParams.annee! : currentSchoolYear();
  const q = (searchParams.q ?? "").trim();
  const classe = Number(searchParams.classe) || undefined;
  const statut = STATUSES.includes(searchParams.statut ?? "") ? searchParams.statut : undefined;
  const page = Math.max(1, parseInt(searchParams.page ?? "1", 10) || 1);

  const where: Prisma.EnrollmentWhereInput = {
    schoolYear: annee,
    ...(classe ? { classId: classe } : {}),
    ...(statut ? { status: statut } : {}),
    ...(q ? { student: { OR: [{ firstName: { contains: q } }, { lastName: { contains: q } }, { matricule: { contains: q } }] } } : {}),
  };

  const [total, enrollments, classes] = await Promise.all([
    db.enrollment.count({ where }),
    db.enrollment.findMany({
      where,
      orderBy: [{ enrolledAt: "desc" }, { id: "desc" }],
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      include: { student: true, schoolClass: true },
    }),
    db.schoolClass.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);

  const params: Record<string, string> = { annee };
  if (q) params.q = q;
  if (classe) params.classe = String(classe);
  if (statut) params.statut = statut;

  return (
    <>
      <PageHeading
        title="Inscriptions"
        subtitle={`Année scolaire ${annee} · ${total} inscription${total > 1 ? "s" : ""}`}
        actions={<Link href="/inscriptions/nouvelle" className={buttonVariants()}>Nouvelle inscription</Link>}
      />
      <Card>
        <CardContent>
          <form method="get" className="mb-5 flex flex-wrap items-end gap-3">
            <div className="min-w-[200px] flex-1">
              <label htmlFor="q" className="mb-1.5 block text-sm font-medium">Recherche</label>
              <Input id="q" name="q" defaultValue={q} placeholder="Nom, prénom ou matricule" />
            </div>
            <div className="w-36">
              <label htmlFor="annee" className="mb-1.5 block text-sm font-medium">Année</label>
              <Select id="annee" name="annee" defaultValue={annee}>{years.map((y) => <option key={y} value={y}>{y}</option>)}</Select>
            </div>
            <div className="w-40">
              <label htmlFor="classe" className="mb-1.5 block text-sm font-medium">Classe</label>
              <Select id="classe" name="classe" defaultValue={classe ? String(classe) : ""}>
                <option value="">Toutes</option>
                {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </Select>
            </div>
            <div className="w-40">
              <label htmlFor="statut" className="mb-1.5 block text-sm font-medium">Statut</label>
              <Select id="statut" name="statut" defaultValue={statut ?? ""}>
                <option value="">Tous</option>
                <option value="INSCRIT">Inscrit</option>
                <option value="EN_ATTENTE">En attente</option>
                <option value="ANNULE">Annulée</option>
              </Select>
            </div>
            <Button type="submit" variant="outline">Filtrer</Button>
            {(q || classe || statut || annee !== currentSchoolYear()) && (
              <Link href="/inscriptions" className={buttonVariants({ variant: "ghost" })}>Réinitialiser</Link>
            )}
          </form>

          <Table>
            <thead>
              <tr><Th>Élève</Th><Th>Classe</Th><Th>Année</Th><Th>Date d’inscription</Th><Th>Statut</Th><Th><span className="sr-only">Actions</span></Th></tr>
            </thead>
            <tbody>
              {enrollments.length === 0 ? (
                <EmptyRow colSpan={6}>Aucune inscription ne correspond à ces critères.</EmptyRow>
              ) : (
                enrollments.map((e) => (
                  <tr key={e.id}>
                    <Td>
                      <Link href={`/eleves/${e.studentId}`} className="font-medium hover:underline">{e.student.lastName} {e.student.firstName}</Link>
                      <p className="font-mono text-xs text-muted-foreground">{e.student.matricule}</p>
                    </Td>
                    <Td>{e.schoolClass.name}</Td>
                    <Td>{e.schoolYear}</Td>
                    <Td>{formatDate(e.enrolledAt)}</Td>
                    <Td><EnrollmentBadge status={e.status} /></Td>
                    <Td className="text-right">
                      <Link href={`/inscriptions/${e.id}/modifier`} className={buttonVariants({ variant: "outline", size: "sm" })}>Modifier</Link>
                    </Td>
                  </tr>
                ))
              )}
            </tbody>
          </Table>
          <Pagination page={page} pages={Math.ceil(total / PAGE_SIZE)} basePath="/inscriptions" params={params} />
        </CardContent>
      </Card>
    </>
  );
}
