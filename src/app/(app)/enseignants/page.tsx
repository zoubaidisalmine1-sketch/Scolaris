import Link from "next/link";
import { requireAdmin } from "@/lib/guards";
import { toggleTeacherActive } from "@/app/actions/teachers";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { PageHeading } from "@/components/common/page-heading";
import { Table, Th, Td, EmptyRow } from "@/components/common/table";
import { Pagination } from "@/components/common/pagination";
import { ActiveBadge } from "@/components/common/status";

export const dynamic = "force-dynamic";
const PAGE_SIZE = 15;

export default async function EnseignantsPage({ searchParams }: { searchParams: { q?: string; page?: string } }) {
  const { db } = await requireAdmin();
  const q = (searchParams.q ?? "").trim();
  const page = Math.max(1, parseInt(searchParams.page ?? "1", 10) || 1);

  const where = q ? { user: { OR: [{ name: { contains: q } }, { email: { contains: q } }] } } : {};

  const [total, teachers] = await Promise.all([
    db.teacher.count({ where }),
    db.teacher.findMany({
      where,
      orderBy: { id: "asc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      include: {
        user: true,
        subjectLinks: { include: { subject: true } },
        assignments: { include: { schoolClass: true } },
      },
    }),
  ]);

  return (
    <>
      <PageHeading
        title="Enseignants"
        subtitle={`${total} enseignant${total > 1 ? "s" : ""}`}
        actions={<Link href="/enseignants/nouveau" className={buttonVariants()}>Nouvel enseignant</Link>}
      />

      <Card>
        <CardContent>
          <form method="get" className="mb-5 flex flex-wrap items-end gap-3">
            <div className="min-w-[200px] flex-1">
              <label htmlFor="q" className="mb-1.5 block text-sm font-medium">Recherche</label>
              <Input id="q" name="q" defaultValue={q} placeholder="Nom ou adresse e-mail" />
            </div>
            <Button type="submit" variant="outline">Rechercher</Button>
            {q && <Link href="/enseignants" className={buttonVariants({ variant: "ghost" })}>Réinitialiser</Link>}
          </form>

          <Table>
            <thead>
              <tr><Th>Enseignant</Th><Th>Matières</Th><Th>Classes</Th><Th>Téléphone</Th><Th>Statut</Th><Th><span className="sr-only">Actions</span></Th></tr>
            </thead>
            <tbody>
              {teachers.length === 0 ? (
                <EmptyRow colSpan={6}>{q ? "Aucun enseignant ne correspond à votre recherche." : "Aucun enseignant pour le moment."}</EmptyRow>
              ) : (
                teachers.map((t) => {
                  const classNames = Array.from(new Set(t.assignments.map((a) => a.schoolClass.name))).sort();
                  const active = t.user.active;
                  return (
                    <tr key={t.id}>
                      <Td>
                        <p className="font-medium">{t.user.name}</p>
                        <p className="text-xs text-muted-foreground">{t.user.email}</p>
                      </Td>
                      <Td>{t.subjectLinks.map((l) => l.subject.name).join(", ") || "—"}</Td>
                      <Td>{classNames.join(", ") || "—"}</Td>
                      <Td>{t.phone ?? "—"}</Td>
                      <Td><ActiveBadge active={active} /></Td>
                      <Td>
                        <div className="flex justify-end gap-2">
                          <Link href={`/enseignants/${t.id}/modifier`} className={buttonVariants({ variant: "outline", size: "sm" })}>Modifier</Link>
                          <form action={toggleTeacherActive}>
                            <input type="hidden" name="id" value={t.id} />
                            <Button type="submit" variant="ghost" size="sm">{active ? "Désactiver" : "Réactiver"}</Button>
                          </form>
                        </div>
                      </Td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </Table>
          <Pagination page={page} pages={Math.ceil(total / PAGE_SIZE)} basePath="/enseignants" params={q ? { q } : {}} />
        </CardContent>
      </Card>
    </>
  );
}
