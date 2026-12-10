import Link from "next/link";
import { notFound } from "next/navigation";
import { requireSession } from "@/lib/session";
import { scopedDb } from "@/lib/scoped-db";
import { KIND_LABEL, KIND_STYLE, loadCalendar, type CalKind } from "@/lib/calendar-data";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Select } from "@/components/ui/select";
import { PageHeading } from "@/components/common/page-heading";
import { MonthGrid } from "@/components/calendar/month-grid";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

const shift = (y: number, m: number, delta: number) => {
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
};
const fmtDay = (iso: string) =>
  new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${iso}T00:00:00Z`));

export default async function CalendrierPage({ searchParams }: { searchParams: { mois?: string; vue?: string; classe?: string } }) {
  const user = await requireSession();
  if (user.schoolId == null || user.role === "SUPER_ADMIN") notFound();
  const db = scopedDb(user.schoolId);
  const isAdmin = user.role === "ADMIN";

  const today = new Date().toISOString().slice(0, 10);
  const mois = /^\d{4}-(0[1-9]|1[0-2])$/.test(searchParams.mois ?? "") ? searchParams.mois! : today.slice(0, 7);
  const [year, month] = mois.split("-").map(Number);
  const vue = searchParams.vue === "liste" ? "liste" : "mois";

  const classes = isAdmin ? await db.schoolClass.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }) : [];
  const classe = classes.find((c) => c.id === Number(searchParams.classe))?.id;

  const items = await loadCalendar(
    user, db, new Date(Date.UTC(year, month - 1, 1)), new Date(Date.UTC(year, month, 0, 23, 59, 59, 999)), classe
  );

  const title = new Intl.DateTimeFormat("fr-FR", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(year, month - 1, 1)));
  const qs = (m: string, v = vue) => `/calendrier?mois=${m}&vue=${v}${classe ? `&classe=${classe}` : ""}`;

  // Vue liste : regroupée par jour de début.
  const byDay = new Map<string, typeof items>();
  for (const i of items) byDay.set(i.start, [...(byDay.get(i.start) ?? []), i]);

  return (
    <>
      <PageHeading
        title="Calendrier scolaire"
        subtitle="Vacances, jours fériés, examens, événements, devoirs à rendre et évaluations."
        actions={isAdmin && <Link href="/calendrier/nouveau" className={buttonVariants()}>Nouvel événement</Link>}
      />

      <Card>
        <CardContent>
          <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
            <div className="flex items-center gap-2">
              <Link href={qs(shift(year, month, -1))} className={buttonVariants({ variant: "outline", size: "sm" })} aria-label="Mois précédent">Précédent</Link>
              <h2 className="min-w-[150px] text-center text-[15px] font-semibold capitalize">{title}</h2>
              <Link href={qs(shift(year, month, 1))} className={buttonVariants({ variant: "outline", size: "sm" })} aria-label="Mois suivant">Suivant</Link>
              <Link href={qs(today.slice(0, 7))} className={buttonVariants({ variant: "ghost", size: "sm" })}>Aujourd’hui</Link>
            </div>

            <div className="flex flex-wrap items-end gap-2">
              {isAdmin && (
                <form method="get" className="flex items-end gap-2">
                  <input type="hidden" name="mois" value={mois} />
                  <input type="hidden" name="vue" value={vue} />
                  <div className="w-40">
                    <label htmlFor="classe" className="mb-1.5 block text-xs font-medium">Classe</label>
                    <Select id="classe" name="classe" defaultValue={classe ? String(classe) : ""} className="h-9">
                      <option value="">Toutes</option>
                      {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </Select>
                  </div>
                  <Button type="submit" variant="outline" size="sm">Filtrer</Button>
                </form>
              )}
              <div className="flex gap-1" role="group" aria-label="Type d’affichage">
                <Link href={qs(mois, "mois")} aria-current={vue === "mois" ? "true" : undefined} className={buttonVariants({ variant: vue === "mois" ? "default" : "outline", size: "sm" })}>Mois</Link>
                <Link href={qs(mois, "liste")} aria-current={vue === "liste" ? "true" : undefined} className={buttonVariants({ variant: vue === "liste" ? "default" : "outline", size: "sm" })}>Liste</Link>
              </div>
            </div>
          </div>

          <ul className="mb-4 flex flex-wrap gap-2 text-xs">
            {(Object.keys(KIND_LABEL) as CalKind[]).map((k) => (
              <li key={k} className={cn("rounded px-2 py-0.5", KIND_STYLE[k])}>{KIND_LABEL[k]}</li>
            ))}
          </ul>

          {vue === "mois" ? (
            <MonthGrid year={year} month={month} items={items} today={today} editable={isAdmin} />
          ) : byDay.size === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">Rien de prévu ce mois-ci.</p>
          ) : (
            <ul className="divide-y">
              {Array.from(byDay, ([iso, list]) => (
                <li key={iso} className="grid gap-3 py-4 sm:grid-cols-[180px_1fr]">
                  <p className="text-sm font-medium capitalize">{fmtDay(iso)}</p>
                  <ul className="space-y-2">
                    {list.map((i) => (
                      <li key={i.key} className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <p className="flex flex-wrap items-center gap-2 text-sm">
                            <span className={cn("rounded px-2 py-0.5 text-xs", KIND_STYLE[i.kind])}>{KIND_LABEL[i.kind]}</span>
                            <span className="font-medium">{i.title}</span>
                          </p>
                          <p className="mt-0.5 text-xs text-muted-foreground">
                            {i.end !== i.start && <>Du {fmtDay(i.start)} au {fmtDay(i.end)} · </>}
                            {i.detail}
                          </p>
                        </div>
                        {isAdmin && i.eventId && (
                          <Link href={`/calendrier/${i.eventId}/modifier`} className={buttonVariants({ variant: "outline", size: "sm" })}>Modifier</Link>
                        )}
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </>
  );
}
