import Link from "next/link";
import { requireAdmin } from "@/lib/guards";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { PageHeading } from "@/components/common/page-heading";
import { Table, Th, Td, EmptyRow } from "@/components/common/table";

export const dynamic = "force-dynamic";

export default async function ClassesPage() {
  const { db } = await requireAdmin();
  const classes = await db.schoolClass.findMany({
    orderBy: { name: "asc" },
    include: { mainTeacher: { include: { user: true } }, _count: { select: { students: true } } },
  });

  return (
    <>
      <PageHeading
        title="Classes"
        subtitle={`${classes.length} classe${classes.length > 1 ? "s" : ""}`}
        actions={<Link href="/classes/nouvelle" className={buttonVariants()}>Nouvelle classe</Link>}
      />
      <Card>
        <CardContent>
          <Table>
            <thead>
              <tr><Th>Classe</Th><Th>Niveau</Th><Th>Effectif</Th><Th>Enseignant principal</Th><Th>Salle</Th><Th><span className="sr-only">Actions</span></Th></tr>
            </thead>
            <tbody>
              {classes.length === 0 ? (
                <EmptyRow colSpan={6}>Aucune classe pour le moment.</EmptyRow>
              ) : (
                classes.map((c) => {
                  const n = c._count.students;
                  return (
                    <tr key={c.id}>
                      <Td className="font-medium">{c.name}</Td>
                      <Td>{c.level}</Td>
                      <Td>
                        <span className="tabular-nums">{n} / {c.capacity}</span>{" "}
                        {n > c.capacity ? <Badge variant="danger">Surchargée</Badge> : n === c.capacity ? <Badge variant="warning">Complète</Badge> : null}
                      </Td>
                      <Td>{c.mainTeacher?.user.name ?? "—"}</Td>
                      <Td>{c.room ?? "—"}</Td>
                      <Td className="text-right">
                        <Link href={`/classes/${c.id}/modifier`} className={buttonVariants({ variant: "outline", size: "sm" })}>Modifier</Link>
                      </Td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </Table>
        </CardContent>
      </Card>
    </>
  );
}
