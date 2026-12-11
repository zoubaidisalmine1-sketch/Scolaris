import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarCheck, NotebookPen, TrendingUp, Users } from "lucide-react";
import { scopedDb } from "@/lib/scoped-db";
import { loadTeacherDashboard } from "@/lib/dashboard-data";
import { fmtNote } from "@/lib/grades";
import { formatDate } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeading } from "@/components/common/page-heading";
import { Table, Th, Td, EmptyRow } from "@/components/common/table";
import { AttendanceBadge } from "@/components/attendance/badges";
import { StatGrid } from "./stat-grid";

type SessionUser = { id: string; role: string; schoolId: number | null; name?: string | null };

export async function TeacherDashboard({ user }: { user: SessionUser }) {
  if (user.schoolId == null || user.role !== "TEACHER") notFound();
  const db = scopedDb(user.schoolId); // schoolId : session

  const teacher = await db.teacher.findFirst({ where: { userId: Number(user.id) } }); // teacherId = moi
  if (!teacher) notFound();
  const d = await loadTeacherDashboard(db, teacher.id);

  return (
    <>
      <PageHeading title={`Bonjour, ${user.name?.trim().split(/\s+/)[0] || "Enseignant"}`} subtitle={`${formatDate(new Date())} · Vos classes · ${d.trimesterLabel}`} />

      <StatGrid
        items={[
          { label: "Mes élèves", value: String(d.studentCount), icon: Users, hint: `Dans ${d.classCount} classe${d.classCount > 1 ? "s" : ""}` },
          { label: "Moyenne de mes classes", value: d.overallAverage == null ? "—" : `${fmtNote(d.overallAverage)} / 20`, icon: TrendingUp, hint: "Sur mes matières uniquement" },
          {
            label: "Absences du jour", value: String(d.absentCount + d.lateCount), icon: CalendarCheck,
            tone: d.absentCount > 0 ? "warning" : "primary", hint: `${d.absentCount} absent(s) · ${d.lateCount} retard(s)`,
          },
          {
            label: "Devoirs à corriger", value: String(d.toCorrect.length), icon: NotebookPen,
            tone: d.toCorrect.length > 0 ? "warning" : "primary", hint: "Date de rendu passée (14 derniers jours)",
          },
        ]}
      />

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <div>
              <CardTitle>Moyennes par classe</CardTitle>
              <CardDescription>Moyenne de la classe dans vos matières, sur 20.</CardDescription>
            </div>
            <Link href="/notes?vue=synthese" className={buttonVariants({ variant: "outline", size: "sm" })}>Synthèse</Link>
          </CardHeader>
          <CardContent>
            {d.classAverages.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">Aucune classe ne vous est affectée pour le moment.</p>
            ) : (
              <ul className="space-y-4">
                {d.classAverages.map((c) => (
                  <li key={c.id}>
                    <div className="mb-1.5 flex items-baseline justify-between gap-3 text-sm">
                      <span>
                        <span className="font-medium">{c.name}</span>{" "}
                        <span className="text-xs text-muted-foreground">
                          {c.teaches ? c.subjects : "Enseignant principal"} · {c.students} élève(s)
                        </span>
                      </span>
                      <span className={`font-semibold tabular-nums ${c.average != null && c.average < 10 ? "text-danger-foreground" : ""}`}>
                        {c.average == null ? "—" : fmtNote(c.average)}
                      </span>
                    </div>
                    <div
                      className="h-2 overflow-hidden rounded-full bg-muted" role="progressbar" aria-label={`Moyenne de la classe ${c.name}`}
                      aria-valuenow={c.average ?? 0} aria-valuemin={0} aria-valuemax={20}
                    >
                      <div
                        className={`h-full rounded-full ${c.average != null && c.average < 10 ? "bg-danger" : "bg-primary"}`}
                        style={{ width: `${((c.average ?? 0) / 20) * 100}%` }}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div>
              <CardTitle>Mes cours du jour</CardTitle>
              <CardDescription>{formatDate(new Date(`${d.today}T00:00:00Z`))}</CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            {d.courses.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">Aucun cours prévu aujourd’hui.</p>
            ) : (
              <ul className="space-y-2">
                {d.courses.map((c) => (
                  <li key={c.id} className="flex items-center justify-between gap-2 rounded-xl border p-3">
                    <div>
                      <p className="text-xs font-medium tabular-nums text-primary">{c.start} – {c.end}</p>
                      <p className="text-sm font-medium">{c.subject}</p>
                      <p className="text-xs text-muted-foreground">Classe {c.className}</p>
                    </div>
                    {c.done ? (
                      <Badge variant="success">Appel fait</Badge>
                    ) : (
                      <Link href={`/absences?cours=${c.classId}-${c.subjectId}&date=${d.today}`} className={buttonVariants({ size: "sm" })}>Faire l’appel</Link>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Absences du jour</CardTitle>
              <CardDescription>Absences et retards que vous avez saisis aujourd’hui.</CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <Table>
              <thead><tr><Th>Élève</Th><Th>Classe</Th><Th>Statut</Th></tr></thead>
              <tbody>
                {d.absencesToday.length === 0 ? (
                  <EmptyRow colSpan={3}>Aucune absence ni retard saisi aujourd’hui.</EmptyRow>
                ) : (
                  d.absencesToday.map((a) => (
                    <tr key={a.id}>
                      <Td className="font-medium">{a.student}</Td>
                      <Td>{a.className}</Td>
                      <Td>
                        <AttendanceBadge status={a.status} />
                        {a.status === "RETARD" && a.minutes ? <span className="ml-1 text-xs text-muted-foreground">{a.minutes} min</span> : null}
                      </Td>
                    </tr>
                  ))
                )}
              </tbody>
            </Table>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div>
              <CardTitle>Devoirs à corriger</CardTitle>
              <CardDescription>Vos devoirs dont la date de rendu est passée.</CardDescription>
            </div>
            <Link href="/devoirs" className={buttonVariants({ variant: "outline", size: "sm" })}>Tous les devoirs</Link>
          </CardHeader>
          <CardContent>
            <Table>
              <thead><tr><Th>Devoir</Th><Th>Classe</Th><Th>Rendu le</Th></tr></thead>
              <tbody>
                {d.toCorrect.length === 0 ? (
                  <EmptyRow colSpan={3}>Aucun devoir en attente de correction.</EmptyRow>
                ) : (
                  d.toCorrect.map((h) => (
                    <tr key={h.id}>
                      <Td>
                        <p className="font-medium">{h.title}</p>
                        <p className="text-xs text-muted-foreground">{h.subject}</p>
                      </Td>
                      <Td>{h.className}</Td>
                      <Td className="whitespace-nowrap">{formatDate(h.dueDate)}</Td>
                    </tr>
                  ))
                )}
              </tbody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
