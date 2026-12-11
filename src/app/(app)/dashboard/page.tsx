import { notFound } from "next/navigation";
import { AlertTriangle, CheckCircle2, TrendingDown } from "lucide-react";
import { requireSession } from "@/lib/session";
import { scopedDb } from "@/lib/scoped-db";
import { prisma } from "@/lib/prisma";
import { formatTND, greeting } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { KpiGrid, type KpiItem } from "@/components/dashboard/kpi-grid";
import { EnrollmentChart, RevenueChart } from "@/components/dashboard/charts";
import { SuperAdminDashboard } from "@/components/dashboard/super-admin-dashboard";
import { TeacherDashboard } from "@/components/dashboard/teacher-dashboard";
import { ParentDashboard } from "@/components/dashboard/parent-dashboard";
import { StudentDashboard } from "@/components/dashboard/student-dashboard";

export const dynamic = "force-dynamic";

function longDate(d: Date) {
  const s = new Intl.DateTimeFormat("fr-FR", { dateStyle: "full" }).format(d);
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/* ---------------------------- Admin d'école ---------------------------- */
async function AdminDashboard({ schoolId, userName }: { schoolId: number; userName: string | null }) {
  const db = scopedDb(schoolId); // filtre schoolId appliqué automatiquement
  const now = new Date();

  const [school, studentCount, unassigned, teacherCount, classes, payments] = await Promise.all([
    prisma.school.findUnique({ where: { id: schoolId } }),
    db.student.count(),
    db.student.count({ where: { classId: null } }),
    db.teacher.count(),
    db.schoolClass.findMany({ orderBy: { name: "asc" }, include: { _count: { select: { students: true } } } }),
    db.payment.findMany({ select: { amount: true, paidAmount: true, paidAt: true } }),
  ]);

  const capacity = classes.reduce((n, c) => n + c.capacity, 0);
  const billed = payments.reduce((n, p) => n + p.amount, 0);
  const collected = payments.reduce((n, p) => n + p.paidAmount, 0);
  const rate = billed > 0 ? Math.round((collected / billed) * 100) : 0;

  const kpis: KpiItem[] = [
    {
      label: "Élèves inscrits", value: String(studentCount), icon: "users",
      hint: unassigned > 0 ? `${unassigned} sans classe` : "Tous affectés à une classe",
    },
    {
      label: "Enseignants", value: String(teacherCount), icon: "teachers",
      hint: teacherCount > 0 ? `${(studentCount / teacherCount).toFixed(1).replace(".", ",")} élèves par enseignant` : "Aucun enseignant",
    },
    { label: "Classes", value: String(classes.length), icon: "classes", hint: `${capacity} places au total` },
    {
      label: "Taux de recouvrement", value: `${rate} %`, icon: "money", progress: rate,
      hint: `${formatTND(collected)} encaissés sur ${formatTND(billed)}`,
    },
  ];

  const enrollment = classes.map((c) => ({ name: c.name, inscrits: c._count.students, capacite: c.capacity }));

  // Encaissements des 6 derniers mois
  const months = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - (5 - i), 1);
    return { year: d.getFullYear(), month: d.getMonth(), name: new Intl.DateTimeFormat("fr-FR", { month: "short" }).format(d), montant: 0 };
  });
  for (const p of payments) {
    if (!p.paidAt || p.paidAmount <= 0) continue;
    const slot = months.find((m) => m.year === p.paidAt!.getFullYear() && m.month === p.paidAt!.getMonth());
    if (slot) slot.montant += p.paidAmount;
  }
  const revenue = months.map((m) => ({ name: m.name, montant: Math.round(m.montant) }));
  const hasRevenue = revenue.some((r) => r.montant > 0);

  // Alertes d'effectif
  const alerts = classes
    .map((c) => ({ name: c.name, n: c._count.students, cap: c.capacity, ratio: c.capacity ? c._count.students / c.capacity : 0 }))
    .filter((c) => c.ratio >= 0.95 || c.ratio <= 0.4)
    .map((c) => ({
      ...c,
      kind: c.ratio > 1 ? "over" : c.ratio >= 0.95 ? "full" : "low",
    }));

  const firstName = userName?.trim().split(/\s+/)[0] || "Admin";

  return (
    <>
      <section className="relative mb-6 animate-fade-in-up overflow-hidden rounded-2xl bg-ink p-6 text-white shadow-float">
        <span className="pointer-events-none absolute -right-16 -top-24 size-72 rounded-full bg-primary/25 blur-3xl" aria-hidden />
        <span className="pointer-events-none absolute -bottom-28 right-32 size-56 rounded-full bg-accent/15 blur-3xl" aria-hidden />
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.14]"
          style={{
            backgroundImage:
              "linear-gradient(to right, rgba(255,255,255,0.5) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.5) 1px, transparent 1px)",
            backgroundSize: "40px 40px",
            maskImage: "radial-gradient(circle at 85% 10%, #000, transparent 65%)",
            WebkitMaskImage: "radial-gradient(circle at 85% 10%, #000, transparent 65%)",
          }}
          aria-hidden
        />
        <div className="relative">
          <p className="text-sm font-medium text-white/60">{longDate(now)}</p>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight sm:text-3xl">{greeting(now)}, {firstName}</h1>
          <p className="mt-1.5 text-sm text-white/70">{school?.name ?? "Votre école"} · Année scolaire 2026-2027</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <span className="rounded-full border border-white/10 bg-white/[0.06] px-3 py-1 text-xs font-medium">{studentCount} élèves</span>
            <span className="rounded-full border border-white/10 bg-white/[0.06] px-3 py-1 text-xs font-medium">{classes.length} classes</span>
            <span className="rounded-full border border-primary/30 bg-primary/20 px-3 py-1 text-xs font-medium text-white">Recouvrement {rate} %</span>
          </div>
        </div>
      </section>

      <KpiGrid items={kpis} />

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <div>
              <CardTitle>Effectifs par classe</CardTitle>
              <CardDescription>Élèves inscrits comparés à la capacité de chaque classe.</CardDescription>
            </div>
            <div className="hidden items-center gap-4 text-xs text-muted-foreground sm:flex">
              <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-primary" />Inscrits</span>
              <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-[#D9D9F7]" />Capacité</span>
            </div>
          </CardHeader>
          <CardContent>
            {enrollment.length ? (
              <EnrollmentChart data={enrollment} />
            ) : (
              <p className="py-16 text-center text-sm text-muted-foreground">Aucune classe pour le moment. Créez votre première classe pour voir les effectifs.</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div>
              <CardTitle>Alertes d’effectif</CardTitle>
              <CardDescription>Classes presque pleines ou peu remplies.</CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            {alerts.length ? (
              <ul className="space-y-3">
                {alerts.map((a) => (
                  <li key={a.name} className="flex items-center gap-3 rounded-xl border p-3">
                    <span className={`flex size-8 shrink-0 items-center justify-center rounded-lg ${a.kind === "low" ? "bg-primary/10 text-primary" : "bg-warning/15 text-warning-foreground"}`}>
                      {a.kind === "low" ? <TrendingDown className="size-4" aria-hidden /> : <AlertTriangle className="size-4" aria-hidden />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium">{a.name}</p>
                      <p className="text-xs text-muted-foreground">{a.n} élèves sur {a.cap} places</p>
                    </div>
                    <Badge variant={a.kind === "over" ? "danger" : a.kind === "full" ? "warning" : "primary"}>
                      {a.kind === "over" ? "Surchargée" : a.kind === "full" ? "Complète" : "Sous-remplie"}
                    </Badge>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="flex flex-col items-center gap-2 py-10 text-center">
                <CheckCircle2 className="size-6 text-success" aria-hidden />
                <p className="text-sm font-medium">Aucune alerte</p>
                <p className="text-xs text-muted-foreground">Les effectifs sont équilibrés dans toutes les classes.</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Card className="mt-4">
        <CardHeader>
          <div>
            <CardTitle>Encaissements mensuels</CardTitle>
            <CardDescription>Montants encaissés au cours des 6 derniers mois, en dinars tunisiens (TND).</CardDescription>
          </div>
        </CardHeader>
        <CardContent>
          {hasRevenue ? (
            <RevenueChart data={revenue} />
          ) : (
            <p className="py-16 text-center text-sm text-muted-foreground">Aucun paiement enregistré sur cette période.</p>
          )}
        </CardContent>
      </Card>
    </>
  );
}

/* ------------------- Aiguillage selon le rôle de la session ------------------- */
export default async function DashboardPage({ searchParams }: { searchParams: { eleve?: string } }) {
  const user = await requireSession();

  switch (user.role) {
    case "SUPER_ADMIN":
      return <SuperAdminDashboard userName={user.name ?? null} />;
    case "ADMIN":
      if (user.schoolId != null) return <AdminDashboard schoolId={user.schoolId} userName={user.name ?? null} />;
      break;
    case "TEACHER":
      return <TeacherDashboard user={user} />;
    case "PARENT":
      return <ParentDashboard user={user} searchParams={searchParams} />;
    case "STUDENT":
      return <StudentDashboard user={user} />;
  }
  notFound();
}
