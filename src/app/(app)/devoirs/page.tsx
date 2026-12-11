import Link from "next/link";
import { notFound } from "next/navigation";
import type { Prisma } from "@prisma/client";
import { Paperclip } from "lucide-react";
import { requireSession } from "@/lib/session";
import { scopedDb } from "@/lib/scoped-db";
import { studentScope } from "@/lib/student-access";
import { deleteHomework, toggleHomeworkDone } from "@/app/actions/homework";
import { deadlineOf, formatDeadline, homeworkStatus, HOMEWORK_STATUS_LABEL, isPastDeadline, type HomeworkStatus } from "@/lib/homework";
import { formatDate, formatDateTime } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Select } from "@/components/ui/select";
import { PageHeading } from "@/components/common/page-heading";
import { Table, Th, Td, EmptyRow } from "@/components/common/table";
import { Pagination } from "@/components/common/pagination";
import { SubmitWorkForm } from "@/components/homework/submit-work-form";

export const dynamic = "force-dynamic";
const PAGE_SIZE = 15;
const STATUS_VARIANT = { A_FAIRE: "primary", REMIS: "primary", FAIT: "success", EN_RETARD: "danger" } as const;
const STATUSES = ["A_FAIRE", "REMIS", "FAIT", "EN_RETARD"];

export default async function DevoirsPage({ searchParams }: { searchParams: { classe?: string; eleve?: string; statut?: string; page?: string } }) {
  const user = await requireSession();
  if (user.schoolId == null || user.role === "SUPER_ADMIN") notFound();
  const db = scopedDb(user.schoolId);

  /* ---------------- Parent / Élève : devoirs de la classe de l'enfant, avec statut ---------------- */
  if (user.role === "PARENT" || user.role === "STUDENT") {
    const isStudent = user.role === "STUDENT";
    const scope = await studentScope(user, db);
    if (!scope) notFound();
    const kids = await db.student.findMany({ where: scope, orderBy: [{ lastName: "asc" }, { firstName: "asc" }] });
    const kid = kids.find((k) => k.id === Number(searchParams.eleve)) ?? kids[0];
    const statut = STATUSES.includes(searchParams.statut ?? "") ? (searchParams.statut as HomeworkStatus) : undefined;

    const homeworks = kid?.classId
      ? await db.homework.findMany({
          where: { classId: kid.classId }, orderBy: { dueDate: "desc" }, take: 60,
          include: { subject: true, teacher: { include: { user: true } } },
        })
      : [];
    const ids = homeworks.map((h) => h.id);
    const [done, submissions] = kid && ids.length
      ? await Promise.all([
          db.homeworkCompletion.findMany({ where: { studentId: kid.id, homeworkId: { in: ids } } }),
          db.homeworkSubmission.findMany({ where: { studentId: kid.id, homeworkId: { in: ids } } }),
        ])
      : [[], []];
    const doneIds = new Set(done.map((d) => d.homeworkId));
    const subByHw = new Map(submissions.map((s) => [s.homeworkId, s]));

    const rows = homeworks
      .map((h) => ({ h, sub: subByHw.get(h.id), status: homeworkStatus(h.dueDate, doneIds.has(h.id), h.dueTime, subByHw.has(h.id)) }))
      .filter((r) => !statut || r.status === statut);

    return (
      <>
        <PageHeading title="Devoirs" subtitle={isStudent ? "Les devoirs de ta classe : remets ton travail avant la date limite." : "Les devoirs de la classe de votre enfant : vous voyez s’il a remis son travail."} />
        <Card className="mb-4">
          <CardContent>
            <form method="get" className="flex flex-wrap items-end gap-3">
              {kids.length > 1 && (
                <div className="w-52">
                  <label htmlFor="eleve" className="mb-1.5 block text-sm font-medium">Enfant</label>
                  <Select id="eleve" name="eleve" defaultValue={kid ? String(kid.id) : ""}>
                    {kids.map((k) => <option key={k.id} value={k.id}>{k.firstName} {k.lastName}</option>)}
                  </Select>
                </div>
              )}
              <div className="w-44">
                <label htmlFor="statut" className="mb-1.5 block text-sm font-medium">Statut</label>
                <Select id="statut" name="statut" defaultValue={statut ?? ""}>
                  <option value="">Tous</option>
                  {STATUSES.map((s) => <option key={s} value={s}>{HOMEWORK_STATUS_LABEL[s as HomeworkStatus]}</option>)}
                </Select>
              </div>
              <Button type="submit" variant="outline">Filtrer</Button>
            </form>
          </CardContent>
        </Card>

        {rows.length === 0 ? (
          <Card><CardContent><p className="py-8 text-center text-sm text-muted-foreground">Aucun devoir à afficher.</p></CardContent></Card>
        ) : (
          <ul className="space-y-3">
            {rows.map(({ h, sub, status }) => {
              const deadline = deadlineOf(h.dueDate, h.dueTime);
              const remainingMs = deadline.getTime() - Date.now();
              const totalMs = Math.max(1, deadline.getTime() - h.createdAt.getTime());
              const remainingPercent = Math.max(0, Math.min(100, Math.round((remainingMs / totalMs) * 100)));
              const remainingDays = Math.ceil(remainingMs / 86400000);
              return (
              <li key={h.id}>
                <Card className="transition-shadow duration-200 hover:shadow-md">
                  <CardContent>
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div className="min-w-0 flex-1">
                        <p className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold">{h.title}</span>
                          <Badge variant={STATUS_VARIANT[status]}>{HOMEWORK_STATUS_LABEL[status]}</Badge>
                        </p>
                        <p className="mt-1 text-sm text-muted-foreground">
                          {h.subject.name} · {h.teacher.user.name} · date limite : {formatDeadline(h.dueDate, h.dueTime)}
                        </p>
                        <div className="mt-4 max-w-md">
                          <div className="mb-1.5 flex justify-between text-xs">
                            <span className="font-medium text-muted-foreground">Temps restant</span>
                            <span className={remainingMs <= 0 ? "font-semibold text-danger-foreground" : remainingDays <= 2 ? "font-semibold text-accent-foreground" : "font-semibold text-primary"}>
                              {remainingMs <= 0 ? "Échéance passée" : `${remainingDays} j restant${remainingDays > 1 ? "s" : ""}`}
                            </span>
                          </div>
                          <div className="h-1.5 overflow-hidden rounded-full bg-muted" role="progressbar" aria-label={`Temps restant pour ${h.title}`} aria-valuenow={remainingPercent} aria-valuemin={0} aria-valuemax={100}>
                            <div
                              className={`h-full rounded-full transition-[width] ${remainingMs <= 0 ? "bg-danger" : remainingDays <= 2 ? "bg-accent" : "bg-primary"}`}
                              style={{ width: `${remainingPercent}%` }}
                            />
                          </div>
                        </div>
                        <p className="mt-2 whitespace-pre-line text-sm">{h.instructions}</p>
                        {h.filePath && (
                          <a href={`/api/fichiers/devoirs/${h.id}`} className="mt-2 inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline">
                            <Paperclip className="size-4" aria-hidden /> {h.fileName}
                          </a>
                        )}
                      </div>
                      {kid && !sub && (
                        <form action={toggleHomeworkDone}>
                          <input type="hidden" name="homeworkId" value={h.id} />
                          <input type="hidden" name="studentId" value={kid.id} />
                          <Button type="submit" variant={status === "FAIT" ? "outline" : "default"} size="sm">
                            {status === "FAIT" ? "Remettre à faire" : "Marquer comme fait"}
                          </Button>
                        </form>
                      )}
                    </div>

                    {/* Remise : l'élève peut remettre ; le parent voit seulement remis / non remis. */}
                    <div className="mt-3 border-t pt-3 text-sm">
                      {sub ? (
                        <p className="flex flex-wrap items-center gap-2">
                          <Badge variant="success">Remis</Badge>
                          <span className="text-muted-foreground">le {formatDateTime(sub.submittedAt)} —</span>
                          <a href={`/api/fichiers/remises/${sub.id}`} className="inline-flex items-center gap-1.5 font-medium text-primary hover:underline">
                            <Paperclip className="size-4" aria-hidden /> {sub.fileName}
                          </a>
                        </p>
                      ) : (
                        <p className="text-muted-foreground">
                          {isPastDeadline(h) ? "Non remis — la date limite est dépassée." : "Non remis pour le moment."}
                        </p>
                      )}
                      {isStudent && (
                        <SubmitWorkForm
                          homeworkId={h.id}
                          deadlineIso={deadlineOf(h.dueDate, h.dueTime).toISOString()}
                          initiallyExpired={isPastDeadline(h)}
                          hasSubmission={!!sub}
                        />
                      )}
                    </div>
                  </CardContent>
                </Card>
              </li>
            );
            })}
          </ul>
        )}
      </>
    );
  }

  /* ---------------- Enseignant : MES devoirs · Admin : lecture seule ---------------- */
  const isTeacher = user.role === "TEACHER";
  let scopeWhere: Prisma.HomeworkWhereInput = {};
  if (isTeacher) {
    const teacher = await db.teacher.findFirst({ where: { userId: Number(user.id) } });
    scopeWhere = { teacherId: teacher?.id ?? -1 };
  }
  const classe = Number(searchParams.classe) || undefined;
  const page = Math.max(1, parseInt(searchParams.page ?? "1", 10) || 1);
  const where: Prisma.HomeworkWhereInput = { AND: [scopeWhere, classe ? { classId: classe } : {}] };

  const [total, homeworks, classes, sizes] = await Promise.all([
    db.homework.count({ where }),
    db.homework.findMany({
      where, orderBy: [{ dueDate: "desc" }, { id: "desc" }], skip: (page - 1) * PAGE_SIZE, take: PAGE_SIZE,
      include: {
        subject: true, schoolClass: true, teacher: { include: { user: true } },
        _count: { select: { completions: true, submissions: true } },
      },
    }),
    db.schoolClass.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
    db.student.groupBy({ by: ["classId"], where: { status: "ACTIF" }, _count: { _all: true } }),
  ]);
  const sizeByClass = new Map(sizes.map((s) => [s.classId, s._count._all]));

  return (
    <>
      <PageHeading
        title="Devoirs"
        subtitle={isTeacher ? "Publiez les devoirs de vos classes et suivez les remises." : "Consultation en lecture seule : les devoirs sont publiés par les enseignants."}
        actions={isTeacher && <Link href="/devoirs/nouveau" className={buttonVariants()}>Nouveau devoir</Link>}
      />
      <Card>
        <CardContent>
          <form method="get" className="mb-5 flex flex-wrap items-end gap-3">
            <div className="w-44">
              <label htmlFor="classe" className="mb-1.5 block text-sm font-medium">Classe</label>
              <Select id="classe" name="classe" defaultValue={classe ? String(classe) : ""}>
                <option value="">Toutes</option>
                {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </Select>
            </div>
            <Button type="submit" variant="outline">Filtrer</Button>
            {classe && <Link href="/devoirs" className={buttonVariants({ variant: "ghost" })}>Réinitialiser</Link>}
          </form>

          <Table>
            <thead>
              <tr>
                <Th>Date limite</Th><Th>Devoir</Th><Th>Classe</Th><Th>Matière</Th>
                {!isTeacher && <Th>Enseignant</Th>}
                <Th>Remises</Th><Th>Faits</Th>
                <Th><span className="sr-only">Actions</span></Th>
              </tr>
            </thead>
            <tbody>
              {homeworks.length === 0 ? (
                <EmptyRow colSpan={8}>Aucun devoir.</EmptyRow>
              ) : (
                homeworks.map((h) => (
                  <tr key={h.id}>
                    <Td className="whitespace-nowrap">
                      {formatDate(h.dueDate)}
                      <span className="block text-xs text-muted-foreground">à {h.dueTime}</span>
                    </Td>
                    <Td>
                      <p className="font-medium">{h.title}</p>
                      {h.filePath && (
                        <a href={`/api/fichiers/devoirs/${h.id}`} className="inline-flex items-center gap-1 text-xs text-primary hover:underline">
                          <Paperclip className="size-3" aria-hidden /> {h.fileName}
                        </a>
                      )}
                    </Td>
                    <Td>{h.schoolClass.name}</Td>
                    <Td>{h.subject.name}</Td>
                    {!isTeacher && <Td>{h.teacher.user.name}</Td>}
                    <Td className="tabular-nums">{h._count.submissions} / {sizeByClass.get(h.classId) ?? 0}</Td>
                    <Td className="tabular-nums">{h._count.completions} / {sizeByClass.get(h.classId) ?? 0}</Td>
                    <Td>
                      <div className="flex justify-end gap-2">
                        <Link href={`/devoirs/${h.id}`} className={buttonVariants({ variant: "outline", size: "sm" })}>Remises</Link>
                        {isTeacher && (
                          <>
                            <Link href={`/devoirs/${h.id}/modifier`} className={buttonVariants({ variant: "outline", size: "sm" })}>Modifier</Link>
                            <form action={deleteHomework}>
                              <input type="hidden" name="id" value={h.id} />
                              <Button type="submit" variant="ghost" size="sm">Supprimer</Button>
                            </form>
                          </>
                        )}
                      </div>
                    </Td>
                  </tr>
                ))
              )}
            </tbody>
          </Table>
          <Pagination page={page} pages={Math.ceil(total / PAGE_SIZE)} basePath="/devoirs" params={classe ? { classe: String(classe) } : {}} />
        </CardContent>
      </Card>
    </>
  );
}
