import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import type { Prisma } from "@prisma/client";
import { requireSession } from "@/lib/session";
import { scopedDb } from "@/lib/scoped-db";
import { studentScope } from "@/lib/student-access";
import { buttonVariants, Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { PageHeading } from "@/components/common/page-heading";
import { Table, Th, Td, EmptyRow } from "@/components/common/table";
import { Pagination } from "@/components/common/pagination";
import { ActiveBadge } from "@/components/common/status";

export const dynamic = "force-dynamic";
const PAGE_SIZE = 15;

export default async function ElevesPage({
  searchParams,
}: { searchParams: { q?: string; classe?: string; statut?: string; page?: string } }) {
  const user = await requireSession();
  if (user.schoolId == null || user.role === "SUPER_ADMIN") notFound(); // le Super Admin ne voit pas les élèves
  const db = scopedDb(user.schoolId);

  const scope = await studentScope(user, db);
  if (!scope) notFound();

  // Un élève n'a qu'un seul dossier : on l'y envoie directement.
  if (user.role === "STUDENT") {
    const me = await db.student.findFirst({ where: scope, select: { id: true } });
    if (me) redirect(`/eleves/${me.id}`);
    notFound();
  }

  const isAdmin = user.role === "ADMIN";
  const canFilter = user.role !== "PARENT";
  const q = (searchParams.q ?? "").trim();
  const classe = Number(searchParams.classe) || undefined;
  const statut = searchParams.statut === "ACTIF" || searchParams.statut === "INACTIF" ? searchParams.statut : undefined;
  const page = Math.max(1, parseInt(searchParams.page ?? "1", 10) || 1);

  const where: Prisma.StudentWhereInput = {
    AND: [
      scope,
      q ? { OR: [{ firstName: { contains: q } }, { lastName: { contains: q } }, { matricule: { contains: q } }] } : {},
      classe ? { classId: classe } : {},
      statut ? { status: statut } : {},
    ],
  };

  const [total, students, classes] = await Promise.all([
    db.student.count({ where }),
    db.student.findMany({
      where,
      orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      include: { schoolClass: true, parent: { include: { user: true } } },
    }),
    db.schoolClass.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);

  const params: Record<string, string> = {};
  if (q) params.q = q;
  if (classe) params.classe = String(classe);
  if (statut) params.statut = statut;

  return (
    <>
      <PageHeading
        title={user.role === "PARENT" ? "Mes enfants" : "Élèves"}
        subtitle={`${total} élève${total > 1 ? "s" : ""}`}
        actions={isAdmin && <Link href="/eleves/nouveau" className={buttonVariants()}>Nouvel élève</Link>}
      />

      <Card>
        <CardContent>
          {canFilter && (
            <form method="get" className="mb-5 flex flex-wrap items-end gap-3">
              <div className="min-w-[200px] flex-1">
                <label htmlFor="q" className="mb-1.5 block text-sm font-medium">Recherche</label>
                <Input id="q" name="q" defaultValue={q} placeholder="Nom, prénom ou matricule" />
              </div>
              <div className="w-44">
                <label htmlFor="classe" className="mb-1.5 block text-sm font-medium">Classe</label>
                <Select id="classe" name="classe" defaultValue={classe ? String(classe) : ""}>
                  <option value="">Toutes les classes</option>
                  {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </Select>
              </div>
              <div className="w-40">
                <label htmlFor="statut" className="mb-1.5 block text-sm font-medium">Statut</label>
                <Select id="statut" name="statut" defaultValue={statut ?? ""}>
                  <option value="">Tous</option>
                  <option value="ACTIF">Actifs</option>
                  <option value="INACTIF">Inactifs</option>
                </Select>
              </div>
              <Button type="submit" variant="outline">Filtrer</Button>
              {(q || classe || statut) && <Link href="/eleves" className={buttonVariants({ variant: "ghost" })}>Réinitialiser</Link>}
            </form>
          )}

          <Table>
            <thead>
              <tr>
                <Th>Matricule</Th><Th>Élève</Th><Th>Classe</Th><Th>Parent</Th><Th>Statut</Th><Th><span className="sr-only">Actions</span></Th>
              </tr>
            </thead>
            <tbody>
              {students.length === 0 ? (
                <EmptyRow colSpan={6}>
                  {q || classe || statut ? "Aucun élève ne correspond à votre recherche." : "Aucun élève pour le moment."}
                </EmptyRow>
              ) : (
                students.map((s) => (
                  <tr key={s.id}>
                    <Td className="font-mono text-xs">{s.matricule}</Td>
                    <Td className="font-medium">{s.lastName} {s.firstName}</Td>
                    <Td>{s.schoolClass?.name ?? "—"}</Td>
                    <Td>{s.parent?.user.name ?? "—"}</Td>
                    <Td><ActiveBadge active={s.status === "ACTIF"} /></Td>
                    <Td className="text-right">
                      <Link href={`/eleves/${s.id}`} className={buttonVariants({ variant: "outline", size: "sm" })}>Voir</Link>
                    </Td>
                  </tr>
                ))
              )}
            </tbody>
          </Table>
          <Pagination page={page} pages={Math.ceil(total / PAGE_SIZE)} basePath="/eleves" params={params} />
        </CardContent>
      </Card>
    </>
  );
}
