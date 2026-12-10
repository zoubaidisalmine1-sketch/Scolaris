import Link from "next/link";
import { notFound } from "next/navigation";
import { requireSession } from "@/lib/session";
import { scopedDb } from "@/lib/scoped-db";
import { studentScope } from "@/lib/student-access";
import { toggleStudentActive } from "@/app/actions/students";
import { formatDate } from "@/lib/format";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeading } from "@/components/common/page-heading";
import { Table, Th, Td, EmptyRow } from "@/components/common/table";
import { ActiveBadge, EnrollmentBadge } from "@/components/common/status";

export const dynamic = "force-dynamic";

export default async function EleveDetail({ params }: { params: { id: string } }) {
  const user = await requireSession();
  if (user.schoolId == null || user.role === "SUPER_ADMIN") notFound();
  const id = Number(params.id);
  if (!Number.isInteger(id)) notFound();

  const db = scopedDb(user.schoolId);
  const scope = await studentScope(user, db);
  if (!scope) notFound();

  // Hors de l'école ou hors de mes droits (autre enfant, autre classe…) : « Introuvable ».
  const s = await db.student.findFirst({
    where: { AND: [{ id }, scope] },
    include: {
      schoolClass: true,
      user: true,
      parent: { include: { user: true } },
      enrollments: { include: { schoolClass: true }, orderBy: { schoolYear: "desc" } },
    },
  });
  if (!s) notFound();

  const isAdmin = user.role === "ADMIN";
  const active = s.status === "ACTIF";

  const rows: [string, React.ReactNode][] = [
    ["Matricule", <span key="m" className="font-mono">{s.matricule}</span>],
    ["Date de naissance", formatDate(s.birthDate)],
    ["Sexe", s.gender === "F" ? "Fille" : s.gender === "M" ? "Garçon" : "—"],
    ["Classe", s.schoolClass ? `${s.schoolClass.name} (${s.schoolClass.level})` : "Aucune classe"],
    ["Année scolaire", s.schoolYear],
    ["Parent lié", s.parent?.user.name ?? "—"],
    ["Téléphone du parent", s.parent?.phone ?? "—"],
    ...(isAdmin ? ([["E-mail de connexion", s.user.email]] as [string, React.ReactNode][]) : []),
  ];

  return (
    <>
      <PageHeading
        title={`${s.firstName} ${s.lastName}`}
        subtitle={user.role === "STUDENT" ? "Votre dossier" : undefined}
        actions={
          <>
            {user.role !== "STUDENT" && <Link href="/eleves" className={buttonVariants({ variant: "outline" })}>Retour</Link>}
            {isAdmin && (
              <>
                <Link href={`/eleves/${s.id}/modifier`} className={buttonVariants({ variant: "outline" })}>Modifier</Link>
                <form action={toggleStudentActive}>
                  <input type="hidden" name="id" value={s.id} />
                  <Button type="submit" variant={active ? "outline" : "default"}>{active ? "Désactiver" : "Réactiver"}</Button>
                </form>
              </>
            )}
          </>
        }
      />

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Informations</CardTitle>
            <ActiveBadge active={active} />
          </CardHeader>
          <CardContent>
            <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
              {rows.map(([label, value]) => (
                <div key={label}>
                  <dt className="text-xs text-muted-foreground">{label}</dt>
                  <dd className="mt-0.5 text-sm font-medium">{value}</dd>
                </div>
              ))}
            </dl>
          </CardContent>
        </Card>
      </div>

      <Card className="mt-4">
        <CardHeader><CardTitle>Historique des inscriptions</CardTitle></CardHeader>
        <CardContent>
          <Table>
            <thead><tr><Th>Année scolaire</Th><Th>Classe</Th><Th>Date d’inscription</Th><Th>Statut</Th></tr></thead>
            <tbody>
              {s.enrollments.length === 0 ? (
                <EmptyRow colSpan={4}>Aucune inscription enregistrée.</EmptyRow>
              ) : (
                s.enrollments.map((e) => (
                  <tr key={e.id}>
                    <Td>{e.schoolYear}</Td><Td>{e.schoolClass.name}</Td><Td>{formatDate(e.enrolledAt)}</Td>
                    <Td><EnrollmentBadge status={e.status} /></Td>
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
