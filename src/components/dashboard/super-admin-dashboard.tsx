import { Building2, CircleCheck, FlaskConical, GraduationCap, PauseCircle } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { PLAN_LABELS, STATUS_LABELS } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeading } from "@/components/common/page-heading";
import { Table, Th, Td, EmptyRow } from "@/components/common/table";
import { StatGrid } from "./stat-grid";
import { buttonVariants } from "@/components/ui/button";
import Link from "next/link";
import { formatDate } from "@/lib/format";

const TONE = { active: "success", trial: "primary", suspended: "danger" } as const;
const DAY = 86400000;

/**
 * Vue agrégée de la plateforme. Le Super Admin ne voit AUCUNE donnée individuelle :
 * uniquement des compteurs par école (pas de nom d'élève, de note, d'absence ni de paiement).
 */
export async function SuperAdminDashboard({ userName }: { userName: string | null }) {
  const schools = await prisma.school.findMany({
    where: { status: { not: "archived" } },
    orderBy: { name: "asc" },
    select: {
      id: true, name: true, status: true, plan: true, subscriptionEnd: true,
      _count: { select: { students: true, teachers: true } },
    },
  });

  const count = (s: string) => schools.filter((x) => x.status === s).length;
  const totalStudents = schools.reduce((n, s) => n + s._count.students, 0);

  const now = Date.now();
  const expiring = schools
    .filter((s) => s.subscriptionEnd)
    .map((s) => ({ ...s, days: Math.ceil((+s.subscriptionEnd! - now) / DAY) }))
    .filter((s) => s.days <= 60)
    .sort((a, b) => a.days - b.days);

  return (
    <>
      <PageHeading
        title={`Bonjour, ${userName?.trim().split(/\s+/)[0] || "Super Admin"}`}
        subtitle={`${formatDate(new Date())} · Vue d’ensemble de la plateforme. Aucune donnée d’élève n’est accessible depuis ce compte.`}
        actions={<Link href="/ecoles/nouvelle" className={buttonVariants()}>Ajouter une école</Link>}
      />

      <StatGrid
        cols={5}
        items={[
          { label: "Écoles", value: String(schools.length), icon: Building2, hint: "Inscrites sur la plateforme" },
          { label: "Actives", value: String(count("active")), icon: CircleCheck, tone: "success", hint: "Abonnement en cours" },
          { label: "En essai", value: String(count("trial")), icon: FlaskConical, hint: "Pas encore d’abonnement" },
          { label: "Suspendues", value: String(count("suspended")), icon: PauseCircle, tone: schools.some((s) => s.status === "suspended") ? "danger" : "primary", hint: "Accès bloqué" },
          { label: "Élèves (total)", value: String(totalStudents), icon: GraduationCap, hint: "Nombre seul, toutes écoles confondues" },
        ]}
      />

      <Card className="mt-4">
        <CardHeader>
          <div>
            <CardTitle>Abonnements à renouveler</CardTitle>
            <CardDescription>Écoles dont l’abonnement est expiré ou se termine dans les 60 prochains jours.</CardDescription>
          </div>
        </CardHeader>
        <CardContent>
          <Table>
            <thead><tr><Th>École</Th><Th>Formule</Th><Th>Fin d’abonnement</Th><Th>Échéance</Th></tr></thead>
            <tbody>
              {expiring.length === 0 ? (
                <EmptyRow colSpan={4}>Aucun abonnement n’arrive à échéance prochainement.</EmptyRow>
              ) : (
                expiring.map((s) => (
                  <tr key={s.id}>
                    <Td className="font-medium">{s.name}</Td>
                    <Td>{PLAN_LABELS[s.plan] ?? s.plan}</Td>
                    <Td className="tabular-nums">{new Intl.DateTimeFormat("fr-FR", { timeZone: "UTC" }).format(s.subscriptionEnd!)}</Td>
                    <Td>
                      {s.days < 0 ? (
                        <Badge variant="danger">Expiré depuis {-s.days} j</Badge>
                      ) : (
                        <Badge variant={s.days <= 30 ? "warning" : "primary"}>Dans {s.days} j</Badge>
                      )}
                    </Td>
                  </tr>
                ))
              )}
            </tbody>
          </Table>
        </CardContent>
      </Card>

      <Card className="mt-4">
        <CardHeader>
          <div>
            <CardTitle>Écoles</CardTitle>
            <CardDescription>Effectifs en nombre uniquement.</CardDescription>
          </div>
        </CardHeader>
        <CardContent>
          <Table>
            <thead>
              <tr><Th>École</Th><Th>Statut</Th><Th>Formule</Th><Th>Élèves</Th><Th>Enseignants</Th><Th>Fin d’abonnement</Th></tr>
            </thead>
            <tbody>
              {schools.map((s) => (
                <tr key={s.id}>
                  <Td className="font-medium">{s.name}</Td>
                  <Td><Badge variant={TONE[s.status as keyof typeof TONE] ?? "neutral"}>{STATUS_LABELS[s.status] ?? s.status}</Badge></Td>
                  <Td>{PLAN_LABELS[s.plan] ?? s.plan}</Td>
                  <Td className="tabular-nums">{s._count.students}</Td>
                  <Td className="tabular-nums">{s._count.teachers}</Td>
                  <Td className="tabular-nums">{s.subscriptionEnd ? new Intl.DateTimeFormat("fr-FR", { timeZone: "UTC" }).format(s.subscriptionEnd) : "—"}</Td>
                </tr>
              ))}
            </tbody>
          </Table>
        </CardContent>
      </Card>
    </>
  );
}
