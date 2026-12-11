import { notFound } from "next/navigation";
import { scopedDb } from "@/lib/scoped-db";
import { studentScope } from "@/lib/student-access";
import { loadStudentDashboard } from "@/lib/dashboard-data";
import { formatDate } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Select } from "@/components/ui/select";
import { PageHeading } from "@/components/common/page-heading";
import { StudentSummary } from "./student-summary";

type SessionUser = { id: string; role: string; schoolId: number | null; schoolName: string | null; name?: string | null };

/**
 * Tableau de bord d'un parent : UNIQUEMENT ses enfants (parentId = lui, via studentScope),
 * dans SON école (schoolId de la session). L'enfant affiché est toujours choisi dans cette liste,
 * jamais directement depuis l'adresse.
 */
export async function ParentDashboard({ user, searchParams }: { user: SessionUser; searchParams: { eleve?: string } }) {
  if (user.schoolId == null || user.role !== "PARENT") notFound();
  const db = scopedDb(user.schoolId);

  const scope = await studentScope(user, db); // { parentId: moi }
  if (!scope) notFound();
  const kids = await db.student.findMany({ where: scope, orderBy: [{ lastName: "asc" }, { firstName: "asc" }] });

  if (kids.length === 0) {
    return (
      <>
        <PageHeading title={`Bonjour, ${user.name?.trim().split(/\s+/)[0] || "Parent"}`} subtitle={`${formatDate(new Date())} · Suivi de vos enfants.`} />
        <Card><CardContent><p className="py-10 text-center text-sm text-muted-foreground">Aucun enfant n’est rattaché à votre compte. Contactez l’administration de l’école.</p></CardContent></Card>
      </>
    );
  }

  const kid = kids.find((k) => k.id === Number(searchParams.eleve)) ?? kids[0];
  const data = await loadStudentDashboard(db, user.schoolName ?? "", kid.id);
  if (!data) notFound();

  return (
    <>
      <PageHeading title={`Bonjour, ${user.name?.trim().split(/\s+/)[0] || "Parent"}`} subtitle={`${formatDate(new Date())} · Suivi de ${data.student.name}${data.student.className ? ` · classe ${data.student.className}` : ""}`} />

      {kids.length > 1 && (
        <Card className="mb-4">
          <CardContent>
            <form method="get" className="flex flex-wrap items-end gap-3">
              <div className="w-60">
                <label htmlFor="eleve" className="mb-1.5 block text-sm font-medium">Enfant</label>
                <Select id="eleve" name="eleve" defaultValue={String(kid.id)}>
                  {kids.map((k) => <option key={k.id} value={k.id}>{k.firstName} {k.lastName}</option>)}
                </Select>
              </div>
              <Button type="submit" variant="outline">Afficher</Button>
            </form>
          </CardContent>
        </Card>
      )}

      <StudentSummary data={data} who="parent" />
    </>
  );
}
