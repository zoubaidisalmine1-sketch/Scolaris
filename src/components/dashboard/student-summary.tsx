import Link from "next/link";
import { CalendarCheck, NotebookPen, TrendingUp, Trophy, Users } from "lucide-react";
import type { StudentDashboardData } from "@/lib/dashboard-data";
import { fmtNote } from "@/lib/grades";
import { formatDate } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, Th, Td, EmptyRow } from "@/components/common/table";
import { AttendanceBadge } from "@/components/attendance/badges";
import { Note } from "@/components/grades/badges";
import { StatGrid } from "./stat-grid";

/** Contenu commun au dashboard Parent (un enfant à la fois) et au dashboard Élève. */
export function StudentSummary({ data, who }: { data: StudentDashboardData; who: "parent" | "student" }) {
  const b = data.bulletin;
  const a = data.absences;
  const totalAbs = a.justified + a.unjustified;
  const possessive = who === "parent" ? "de l’enfant" : "";

  return (
    <>
      <StatGrid
        cols={5}
        items={[
          { label: "Moyenne générale", value: b?.general == null ? "—" : `${fmtNote(b.general)} / 20`, icon: TrendingUp, hint: `${data.trimesterLabel} · année ${data.schoolYear}` },
          { label: "Moyenne de la classe", value: b?.classGeneral == null ? "—" : `${fmtNote(b.classGeneral)} / 20`, icon: Users, hint: data.student.className ? `Classe ${data.student.className}` : "Aucune classe" },
          { label: "Rang", value: b ? b.rankText : "—", icon: Trophy, hint: "Dans la classe, ce trimestre" },
          {
            label: "Devoirs à faire", value: String(data.todoCount), icon: NotebookPen,
            tone: data.lateCount > 0 ? "danger" : "primary", hint: data.lateCount > 0 ? `dont ${data.lateCount} en retard` : "Aucun en retard",
          },
          {
            label: "Absences", value: String(totalAbs), icon: CalendarCheck,
            tone: a.unjustified > 0 ? "warning" : "primary", hint: `${a.unjustified} non justifiée(s) · ${a.late} retard(s)`,
          },
        ]}
      />

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Moyennes par matière</CardTitle>
              <CardDescription>Sur 20, pondérées par les coefficients {possessive}.</CardDescription>
            </div>
            {b && <Link href={`/bulletins/${data.student.id}?t=${data.trimester}`} className={buttonVariants({ variant: "outline", size: "sm" })}>Bulletin</Link>}
          </CardHeader>
          <CardContent>
            <Table>
              <thead><tr><Th>Matière</Th><Th>Coef.</Th><Th>Moyenne</Th><Th>Classe</Th></tr></thead>
              <tbody>
                {!b || b.subjects.length === 0 ? (
                  <EmptyRow colSpan={4}>{data.student.className ? "Aucune matière pour cette classe." : "Aucune classe : pas de moyennes."}</EmptyRow>
                ) : (
                  b.subjects.map((s) => (
                    <tr key={s.id}>
                      <Td className="font-medium">{s.name}</Td>
                      <Td className="tabular-nums">{String(s.coefficient).replace(".", ",")}</Td>
                      <Td className="font-medium"><Note value={s.average} /></Td>
                      <Td><Note value={s.classAverage} /></Td>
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
              <CardTitle>5 dernières notes</CardTitle>
              <CardDescription>Les notes les plus récentes, sur 20.</CardDescription>
            </div>
            <Link href="/notes" className={buttonVariants({ variant: "outline", size: "sm" })}>Toutes les notes</Link>
          </CardHeader>
          <CardContent>
            <Table>
              <thead><tr><Th>Date</Th><Th>Matière</Th><Th>Évaluation</Th><Th>Note</Th></tr></thead>
              <tbody>
                {data.lastGrades.length === 0 ? (
                  <EmptyRow colSpan={4}>Aucune note pour le moment.</EmptyRow>
                ) : (
                  data.lastGrades.map((g) => (
                    <tr key={g.id}>
                      <Td className="whitespace-nowrap">{formatDate(g.date)}</Td>
                      <Td className="font-medium">{g.subject}</Td>
                      <Td>{g.title}</Td>
                      <Td className="font-medium"><Note value={g.value} /></Td>
                    </tr>
                  ))
                )}
              </tbody>
            </Table>
          </CardContent>
        </Card>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Devoirs à faire</CardTitle>
              <CardDescription>Les plus urgents en premier.</CardDescription>
            </div>
            <Link href="/devoirs" className={buttonVariants({ variant: "outline", size: "sm" })}>Tous les devoirs</Link>
          </CardHeader>
          <CardContent>
            <Table>
              <thead><tr><Th>Devoir</Th><Th>À rendre le</Th><Th>Statut</Th></tr></thead>
              <tbody>
                {data.todo.length === 0 ? (
                  <EmptyRow colSpan={3}>Aucun devoir en attente.</EmptyRow>
                ) : (
                  data.todo.map((h) => (
                    <tr key={h.id}>
                      <Td>
                        <p className="font-medium">{h.title}</p>
                        <p className="text-xs text-muted-foreground">{h.subject}</p>
                      </Td>
                      <Td className="whitespace-nowrap">{formatDate(h.dueDate)}</Td>
                      <Td><Badge variant={h.late ? "danger" : "primary"}>{h.late ? "En retard" : "À faire"}</Badge></Td>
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
              <CardTitle>Absences et retards</CardTitle>
              <CardDescription>
                {data.trimesterLabel} : {a.justified} justifiée(s), {a.unjustified} non justifiée(s), {a.late} retard(s) ({a.lateMinutes} min).
              </CardDescription>
            </div>
            <Link href="/absences" className={buttonVariants({ variant: "outline", size: "sm" })}>Détail</Link>
          </CardHeader>
          <CardContent>
            <Table>
              <thead><tr><Th>Date</Th><Th>Matière</Th><Th>Statut</Th></tr></thead>
              <tbody>
                {a.recent.length === 0 ? (
                  <EmptyRow colSpan={3}>Aucune absence ni retard ce trimestre.</EmptyRow>
                ) : (
                  a.recent.map((r) => (
                    <tr key={r.id}>
                      <Td className="whitespace-nowrap">{formatDate(r.date)}</Td>
                      <Td>{r.subject}</Td>
                      <Td>
                        <AttendanceBadge status={r.status} />
                        {r.status === "RETARD" && r.minutes ? <span className="ml-1 text-xs text-muted-foreground">{r.minutes} min</span> : null}
                      </Td>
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
