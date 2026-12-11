import { notFound } from "next/navigation";
import { scopedDb } from "@/lib/scoped-db";
import { studentScope } from "@/lib/student-access";
import { loadStudentDashboard } from "@/lib/dashboard-data";
import { formatDate } from "@/lib/format";
import { Card, CardContent } from "@/components/ui/card";
import { PageHeading } from "@/components/common/page-heading";
import { StudentSummary } from "./student-summary";

type SessionUser = { id: string; role: string; schoolId: number | null; schoolName: string | null; name?: string | null };

/** Tableau de bord d'un élève : UNIQUEMENT son propre dossier (studentId = lui, via studentScope). */
export async function StudentDashboard({ user }: { user: SessionUser }) {
  if (user.schoolId == null || user.role !== "STUDENT") notFound();
  const db = scopedDb(user.schoolId);

  const scope = await studentScope(user, db); // { userId: moi }
  if (!scope) notFound();
  const me = await db.student.findFirst({ where: scope, select: { id: true } });

  if (!me) {
    return (
      <>
        <PageHeading title={`Bonjour, ${user.name?.trim().split(/\s+/)[0] || "Élève"}`} subtitle={`${formatDate(new Date())} · Ton espace.`} />
        <Card><CardContent><p className="py-10 text-center text-sm text-muted-foreground">Aucun dossier élève n’est rattaché à ton compte. Contacte l’administration de l’école.</p></CardContent></Card>
      </>
    );
  }

  const data = await loadStudentDashboard(db, user.schoolName ?? "", me.id);
  if (!data) notFound();

  return (
    <>
      <PageHeading title={`Bonjour, ${data.student.firstName}`} subtitle={`${formatDate(new Date())} · ${data.student.className ? `Classe ${data.student.className} · ` : ""}Ton espace scolaire.`} />
      <StudentSummary data={data} who="student" />
    </>
  );
}
