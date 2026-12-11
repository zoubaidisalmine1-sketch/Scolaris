import type { Prisma } from "@prisma/client";
import Link from "next/link";
import { requireAdmin } from "@/lib/guards";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { PageHeading } from "@/components/common/page-heading";
import { Table, Th, Td, EmptyRow } from "@/components/common/table";
import { Pagination } from "@/components/common/pagination";

export const dynamic = "force-dynamic";
const PAGE_SIZE = 15;

export default async function ParentsPage({ searchParams }: { searchParams: { q?: string; page?: string } }) {
  const { db } = await requireAdmin();
  const q = (searchParams.q ?? "").trim().slice(0, 100);
  const page = Math.max(1, parseInt(searchParams.page ?? "1", 10) || 1);
  const where: Prisma.ParentWhereInput = q ? {
    OR: [
      { user: { OR: [{ name: { contains: q } }, { email: { contains: q } }] } },
      { phone: { contains: q } },
      { students: { some: { OR: [{ firstName: { contains: q } }, { lastName: { contains: q } }] } } },
    ],
  } : {};

  const [total, parents] = await Promise.all([
    db.parent.count({ where }),
    db.parent.findMany({
      where,
      orderBy: { user: { name: "asc" } },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      include: {
        user: { select: { name: true, email: true } },
        students: {
          orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
          select: { id: true, firstName: true, lastName: true, schoolClass: { select: { name: true } } },
        },
      },
    }),
  ]);

  return (
    <>
      <PageHeading title="Parents" subtitle={`${total} parent${total > 1 ? "s" : ""} dans votre école`} />
      <Card>
        <CardContent>
          <form method="get" className="mb-5 flex flex-wrap items-end gap-3">
            <div className="min-w-[200px] flex-1">
              <label htmlFor="q" className="mb-1.5 block text-sm font-medium">Rechercher un parent</label>
              <Input id="q" name="q" defaultValue={q} placeholder="Nom, e-mail, téléphone ou nom de l’élève" />
            </div>
            <Button type="submit" variant="outline">Rechercher</Button>
            {q && <Link href="/parents" className={buttonVariants({ variant: "ghost" })}>Réinitialiser</Link>}
          </form>

          <Table>
            <thead>
              <tr><Th>Parent</Th><Th>Téléphone</Th><Th>Élève(s)</Th></tr>
            </thead>
            <tbody>
              {parents.length === 0 ? (
                <EmptyRow colSpan={3}>{q ? "Aucun parent ne correspond à cette recherche." : "Aucun parent enregistré pour le moment."}</EmptyRow>
              ) : (
                parents.map((parent) => (
                  <tr key={parent.id}>
                    <Td>
                      <p className="font-medium">{parent.user.name}</p>
                      <a className="text-sm text-primary hover:underline" href={`mailto:${parent.user.email}`}>{parent.user.email}</a>
                    </Td>
                    <Td>
                      {parent.phone ? <a className="text-primary hover:underline" href={`tel:${parent.phone}`}>{parent.phone}</a> : "—"}
                    </Td>
                    <Td>
                      {parent.students.length ? (
                        <ul className="space-y-1">
                          {parent.students.map((student) => (
                            <li key={student.id}>
                              {student.firstName} {student.lastName}
                              <span className="text-muted-foreground">{student.schoolClass ? ` · ${student.schoolClass.name}` : ""}</span>
                            </li>
                          ))}
                        </ul>
                      ) : "—"}
                    </Td>
                  </tr>
                ))
              )}
            </tbody>
          </Table>
          <Pagination page={page} pages={Math.ceil(total / PAGE_SIZE)} basePath="/parents" params={q ? { q } : {}} />
        </CardContent>
      </Card>
    </>
  );
}
