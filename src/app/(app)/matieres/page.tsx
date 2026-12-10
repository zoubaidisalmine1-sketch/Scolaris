import Link from "next/link";
import { requireAdmin } from "@/lib/guards";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { PageHeading } from "@/components/common/page-heading";
import { Table, Th, Td, EmptyRow } from "@/components/common/table";

export const dynamic = "force-dynamic";

export default async function MatieresPage() {
  const { db } = await requireAdmin();
  const subjects = await db.subject.findMany({
    orderBy: { name: "asc" },
    include: { leadTeacher: { include: { user: true } } },
  });

  return (
    <>
      <PageHeading
        title="Matières"
        subtitle="Les notes sont sur 20 ; le coefficient pondère la matière dans la moyenne."
        actions={<Link href="/matieres/nouvelle" className={buttonVariants()}>Nouvelle matière</Link>}
      />
      <Card>
        <CardContent>
          <Table>
            <thead><tr><Th>Matière</Th><Th>Coefficient</Th><Th>Enseignant</Th><Th><span className="sr-only">Actions</span></Th></tr></thead>
            <tbody>
              {subjects.length === 0 ? (
                <EmptyRow colSpan={4}>Aucune matière pour le moment.</EmptyRow>
              ) : (
                subjects.map((s) => (
                  <tr key={s.id}>
                    <Td className="font-medium">{s.name}</Td>
                    <Td className="tabular-nums">{String(s.coefficient).replace(".", ",")}</Td>
                    <Td>{s.leadTeacher?.user.name ?? "—"}</Td>
                    <Td className="text-right">
                      <Link href={`/matieres/${s.id}/modifier`} className={buttonVariants({ variant: "outline", size: "sm" })}>Modifier</Link>
                    </Td>
                  </tr>
                ))
              )}
            </tbody>
          </Table>
        </CardContent>
      </Card>
    </>
  );
}
