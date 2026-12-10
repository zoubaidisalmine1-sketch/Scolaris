import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { requireSession } from "@/lib/session";
import { scopedDb } from "@/lib/scoped-db";
import { studentScope } from "@/lib/student-access";
import { parseTrimester, TRIMESTERS } from "@/lib/trimester";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { PageHeading } from "@/components/common/page-heading";
import { Table, Th, Td, EmptyRow } from "@/components/common/table";
import { ClassReport } from "@/components/grades/class-report";

export const dynamic = "force-dynamic";

export default async function BulletinsPage({ searchParams }: { searchParams: { classe?: string; t?: string } }) {
  const user = await requireSession();
  // L'enseignant ne voit que ses matières : pas de bulletin complet. Le Super Admin ne voit pas ces données.
  if (user.schoolId == null || !["ADMIN", "PARENT", "STUDENT"].includes(user.role)) notFound();
  const trimester = parseTrimester(searchParams.t);

  if (user.role === "ADMIN") {
    return (
      <>
        <PageHeading title="Bulletins" subtitle="Choisissez une classe et un trimestre, puis ouvrez le bulletin d’un élève." />
        <ClassReport user={user} searchParams={searchParams} basePath="/bulletins" />
      </>
    );
  }

  const db = scopedDb(user.schoolId);
  const scope = await studentScope(user, db);
  if (!scope) notFound();
  const kids = await db.student.findMany({ where: scope, include: { schoolClass: true }, orderBy: [{ lastName: "asc" }] });

  if (user.role === "STUDENT") {
    if (kids[0]) redirect(`/bulletins/${kids[0].id}?t=${trimester}`);
    notFound();
  }

  return (
    <>
      <PageHeading title="Bulletins" subtitle="Les bulletins de vos enfants." />
      <Card>
        <CardContent>
          <Table>
            <thead><tr><Th>Enfant</Th><Th>Classe</Th><Th>Bulletin</Th></tr></thead>
            <tbody>
              {kids.length === 0 ? (
                <EmptyRow colSpan={3}>Aucun enfant rattaché à votre compte.</EmptyRow>
              ) : (
                kids.map((k) => (
                  <tr key={k.id}>
                    <Td className="font-medium">{k.firstName} {k.lastName}</Td>
                    <Td>{k.schoolClass?.name ?? "—"}</Td>
                    <Td>
                      <div className="flex flex-wrap gap-2">
                        {TRIMESTERS.map((t) => (
                          <Link key={t.value} href={`/bulletins/${k.id}?t=${t.value}`} className={buttonVariants({ variant: t.value === trimester ? "default" : "outline", size: "sm" })}>
                            {t.label}
                          </Link>
                        ))}
                      </div>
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
