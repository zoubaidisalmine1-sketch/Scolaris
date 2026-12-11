import Link from "next/link";
import { notFound } from "next/navigation";
import { Building2 } from "lucide-react";
import { requireSession } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { archiveSchool } from "@/app/actions/schools";
import { PLAN_LABELS, STATUS_LABELS } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeading } from "@/components/common/page-heading";

export const dynamic = "force-dynamic";

const TONE = { active: "success", trial: "primary", suspended: "danger", archived: "neutral" } as const;

type SchoolRow = {
  id: number;
  name: string;
  status: string;
  plan: string;
  subscriptionEnd: Date | null;
  _count: { students: number; teachers: number };
};

function SchoolsCards({ schools, archived = false }: { schools: SchoolRow[]; archived?: boolean }) {
  if (schools.length === 0) {
    return (
      <Card>
        <CardContent>
          <p className="py-10 text-center text-sm text-muted-foreground">
            {archived ? "Aucune école archivée." : "Aucune école n’a encore été créée."}
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <ul className="grid gap-4 xl:grid-cols-2">
      {schools.map((school) => (
        <li key={school.id}>
          <Card className="h-full transition-all duration-200 hover:-translate-y-1 hover:shadow-lg">
            <CardContent>
              <div className="flex items-start gap-3">
                <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <Building2 className="size-5" aria-hidden />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-base font-bold">{school.name}</p>
                  <div className="mt-1.5 flex flex-wrap items-center gap-2">
                    <Badge variant={TONE[school.status as keyof typeof TONE] ?? "neutral"}>
                      {STATUS_LABELS[school.status] ?? school.status}
                    </Badge>
                    <span className="text-xs text-muted-foreground">{PLAN_LABELS[school.plan] ?? school.plan}</span>
                  </div>
                </div>
              </div>

              <div className="mt-5 grid grid-cols-2 gap-3 rounded-xl bg-muted/70 p-3 sm:grid-cols-3">
                <div>
                  <p className="text-xs text-muted-foreground">Élèves</p>
                  <p className="mt-1 text-lg font-bold tabular-nums">{school._count.students}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Enseignants</p>
                  <p className="mt-1 text-lg font-bold tabular-nums">{school._count.teachers}</p>
                </div>
                <div className="col-span-2 sm:col-span-1">
                  <p className="text-xs text-muted-foreground">Fin d’abonnement</p>
                  <p className="mt-1 text-sm font-semibold tabular-nums">
                    {school.subscriptionEnd ? new Intl.DateTimeFormat("fr-FR", { timeZone: "UTC" }).format(school.subscriptionEnd) : "—"}
                  </p>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap justify-end gap-2">
                <Link href={`/ecoles/${school.id}/modifier`} className={buttonVariants({ variant: "outline", size: "sm" })}>
                  {archived ? "Restaurer / modifier" : "Modifier"}
                </Link>
                {!archived && (
                  <form action={archiveSchool}>
                    <input type="hidden" name="id" value={school.id} />
                    <Button type="submit" variant="danger" size="sm">Archiver</Button>
                  </form>
                )}
              </div>
            </CardContent>
          </Card>
        </li>
      ))}
    </ul>
  );
}

export default async function SchoolsPage() {
  const user = await requireSession();
  if (user.role !== "SUPER_ADMIN") notFound();

  const schools = await prisma.school.findMany({
    orderBy: { name: "asc" },
    select: {
      id: true,
      name: true,
      status: true,
      plan: true,
      subscriptionEnd: true,
      _count: { select: { students: true, teachers: true } },
    },
  });
  const activeSchools = schools.filter((school) => school.status !== "archived");
  const archivedSchools = schools.filter((school) => school.status === "archived");

  return (
    <>
      <PageHeading
        title="Écoles"
        subtitle="Gérez les écoles et leurs accès à la plateforme."
        actions={<Link href="/ecoles/nouvelle" className={buttonVariants()}>Ajouter une école</Link>}
      />
      <section>
        <h2 className="mb-3 text-lg font-semibold">Écoles principales ({activeSchools.length})</h2>
        <SchoolsCards schools={activeSchools} />
      </section>
      <section className="mt-8">
        <CardHeader className="px-0">
          <CardTitle>Archives ({archivedSchools.length})</CardTitle>
          <CardDescription>Les écoles archivées sont conservées et peuvent être restaurées.</CardDescription>
        </CardHeader>
        <SchoolsCards schools={archivedSchools} archived />
      </section>
    </>
  );
}
