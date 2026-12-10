import Link from "next/link";
import { notFound } from "next/navigation";
import { CircleCheck, Clock, Paperclip, TriangleAlert } from "lucide-react";
import { requireSession } from "@/lib/session";
import { scopedDb } from "@/lib/scoped-db";
import { teacherClassIds } from "@/lib/teacher-access";
import { deadlineOf, formatDeadline, isPastDeadline } from "@/lib/homework";
import { formatDateTime } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeading } from "@/components/common/page-heading";
import { Table, Th, Td, EmptyRow } from "@/components/common/table";
import { StatGrid } from "@/components/dashboard/stat-grid";

export const dynamic = "force-dynamic";

const kb = (n: number) => (n >= 1048576 ? `${(n / 1048576).toFixed(1).replace(".", ",")} Mo` : `${Math.max(1, Math.round(n / 1024))} Ko`);

/**
 * Tableau des remises d'un devoir : tous les élèves de la classe.
 * Enseignant : devoirs de SES classes (peut modifier le sien). Admin : lecture seule.
 */
export default async function DevoirDetail({ params }: { params: { id: string } }) {
  const user = await requireSession();
  if (user.schoolId == null || (user.role !== "TEACHER" && user.role !== "ADMIN")) notFound();
  const id = Number(params.id);
  if (!Number.isInteger(id)) notFound();
  const db = scopedDb(user.schoolId);

  const hw = await db.homework.findFirst({
    where: { id },
    include: { subject: true, schoolClass: true, teacher: { include: { user: true } } },
  });
  if (!hw) notFound(); // devoir d'une autre école : introuvable

  let isOwner = false;
  if (user.role === "TEACHER") {
    const teacher = await db.teacher.findFirst({ where: { userId: Number(user.id) } });
    if (!teacher) notFound();
    isOwner = hw.teacherId === teacher.id;
    if (!isOwner && !(await teacherClassIds(db, teacher.id)).includes(hw.classId)) notFound(); // pas une de SES classes
  }

  const [students, submissions] = await Promise.all([
    db.student.findMany({
      where: { classId: hw.classId, status: "ACTIF" },
      orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
      select: { id: true, firstName: true, lastName: true, matricule: true },
    }),
    db.homeworkSubmission.findMany({ where: { homeworkId: hw.id } }),
  ]);
  const subByStudent = new Map(submissions.map((s) => [s.studentId, s]));

  const deadline = deadlineOf(hw.dueDate, hw.dueTime);
  const past = isPastDeadline(hw);

  const rows = students.map((s) => {
    const sub = subByStudent.get(s.id);
    const kind = sub ? (sub.submittedAt <= deadline ? "A_TEMPS" : "TARDIF") : past ? "BLOQUE" : "NON_REMIS";
    return { s, sub, kind };
  });
  const onTime = rows.filter((r) => r.sub).length;
  const blocked = rows.filter((r) => r.kind === "BLOQUE").length;
  const notYet = rows.filter((r) => r.kind === "NON_REMIS").length;

  return (
    <>
      <PageHeading
        title={hw.title}
        subtitle={`${hw.subject.name} · classe ${hw.schoolClass.name} · ${hw.teacher.user.name}`}
        actions={
          <>
            <Link href="/devoirs" className={buttonVariants({ variant: "outline" })}>Retour</Link>
            {isOwner && <Link href={`/devoirs/${hw.id}/modifier`} className={buttonVariants({ variant: "outline" })}>Modifier</Link>}
          </>
        }
      />

      {user.role === "ADMIN" && (
        <p className="mb-4 text-sm text-muted-foreground">Consultation en lecture seule : les remises sont déposées par les élèves.</p>
      )}

      <StatGrid
        items={[
          { label: "Remis", value: `${onTime} / ${students.length}`, icon: CircleCheck, tone: "success", hint: "Élèves ayant remis leur travail" },
          { label: "Non remis", value: String(notYet), icon: Clock, hint: past ? "—" : "Encore dans les délais" },
          { label: "En retard (bloqué)", value: String(blocked), icon: TriangleAlert, tone: blocked > 0 ? "danger" : "primary", hint: "Date limite dépassée, envoi impossible" },
          { label: "Date limite", value: formatDeadline(hw.dueDate, hw.dueTime), icon: Clock, tone: past ? "danger" : "primary", hint: past ? "Dépassée" : "Les remises sont ouvertes" },
        ]}
      />

      <Card className="mt-4">
        <CardHeader><CardTitle>Consignes</CardTitle></CardHeader>
        <CardContent>
          <p className="whitespace-pre-line text-sm">{hw.instructions}</p>
          {hw.filePath && (
            <a href={`/api/fichiers/devoirs/${hw.id}`} className="mt-3 inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline">
              <Paperclip className="size-4" aria-hidden /> {hw.fileName}
            </a>
          )}
        </CardContent>
      </Card>

      <Card className="mt-4">
        <CardHeader><CardTitle>Remises des élèves</CardTitle></CardHeader>
        <CardContent>
          <Table>
            <thead><tr><Th>Élève</Th><Th>Statut</Th><Th>Date d’envoi</Th><Th>Fichier</Th><Th><span className="sr-only">Télécharger</span></Th></tr></thead>
            <tbody>
              {rows.length === 0 ? (
                <EmptyRow colSpan={5}>Aucun élève actif dans cette classe.</EmptyRow>
              ) : (
                rows.map(({ s, sub, kind }) => (
                  <tr key={s.id}>
                    <Td>
                      <p className="font-medium">{s.lastName} {s.firstName}</p>
                      <p className="font-mono text-xs text-muted-foreground">{s.matricule}</p>
                    </Td>
                    <Td>
                      {kind === "A_TEMPS" && <Badge variant="success">Remis à temps</Badge>}
                      {kind === "TARDIF" && <Badge variant="warning">Remis (limite modifiée depuis)</Badge>}
                      {kind === "BLOQUE" && <Badge variant="danger">En retard - bloqué</Badge>}
                      {kind === "NON_REMIS" && <Badge variant="neutral">Non remis</Badge>}
                    </Td>
                    <Td className="whitespace-nowrap">{sub ? formatDateTime(sub.submittedAt) : "—"}</Td>
                    <Td className="text-muted-foreground">{sub ? `${sub.fileName} · ${kb(sub.fileSize)}` : "—"}</Td>
                    <Td className="text-right">
                      {sub && (
                        <a href={`/api/fichiers/remises/${sub.id}`} className={buttonVariants({ variant: "outline", size: "sm" })}>Télécharger</a>
                      )}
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
