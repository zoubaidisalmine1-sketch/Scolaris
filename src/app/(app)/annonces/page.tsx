import Link from "next/link";
import { notFound } from "next/navigation";
import type { Prisma } from "@prisma/client";
import { requireSession } from "@/lib/session";
import { scopedDb } from "@/lib/scoped-db";
import { studentScope } from "@/lib/student-access";
import { teacherClassIds } from "@/lib/teacher-access";
import { deleteAnnouncement } from "@/app/actions/announcements";
import { formatDateTime } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { PageHeading } from "@/components/common/page-heading";
import { Pagination } from "@/components/common/pagination";

export const dynamic = "force-dynamic";
const PAGE_SIZE = 10;

export default async function AnnoncesPage({ searchParams }: { searchParams: { page?: string } }) {
  const user = await requireSession();
  if (user.schoolId == null || user.role === "SUPER_ADMIN") notFound();
  const db = scopedDb(user.schoolId);
  const uid = Number(user.id);
  const canPublish = user.role === "ADMIN" || user.role === "TEACHER";

  // Ce que chacun peut lire : Admin = tout ; Enseignant = école + ses classes + les siennes ; Parent / Élève = école + leur classe.
  let where: Prisma.AnnouncementWhereInput = {};
  if (user.role === "TEACHER") {
    const teacher = await db.teacher.findFirst({ where: { userId: uid } });
    const classIds = teacher ? await teacherClassIds(db, teacher.id) : [];
    where = {
      OR: [
        { target: "ECOLE", audience: { in: ["TOUS", "ENSEIGNANTS"] } },
        { authorId: uid },
        { classId: { in: classIds }, audience: { in: ["TOUS", "ENSEIGNANTS"] } },
      ],
    };
  } else if (user.role !== "ADMIN") {
    const scope = await studentScope(user, db);
    const kids = scope ? await db.student.findMany({ where: scope, select: { classId: true } }) : [];
    const allowedAudiences = user.role === "STUDENT" ? ["TOUS", "ELEVES"] : ["TOUS", "PARENTS"];
    where = {
      audience: { in: allowedAudiences },
      OR: [
        { target: "ECOLE" },
        { classId: { in: kids.flatMap((k) => (k.classId ? [k.classId] : [])) } },
      ],
    };
  }

  const page = Math.max(1, parseInt(searchParams.page ?? "1", 10) || 1);
  const [total, announcements] = await Promise.all([
    db.announcement.count({ where }),
    db.announcement.findMany({
      where, orderBy: { createdAt: "desc" }, skip: (page - 1) * PAGE_SIZE, take: PAGE_SIZE,
      include: { author: true, schoolClass: true },
    }),
  ]);

  return (
    <>
      <PageHeading
        title="Annonces"
        subtitle={canPublish ? "Informez toute l’école ou une classe." : "Les informations de l’école et de la classe."}
        actions={canPublish && <Link href="/annonces/nouvelle" className={buttonVariants()}>Nouvelle annonce</Link>}
      />

      {announcements.length === 0 ? (
        <Card><CardContent><p className="py-8 text-center text-sm text-muted-foreground">Aucune annonce pour le moment.</p></CardContent></Card>
      ) : (
        <ul className="space-y-3">
          {announcements.map((a) => {
            const canDelete = user.role === "ADMIN" || (user.role === "TEACHER" && a.authorId === uid);
            return (
              <li key={a.id}>
                <Card>
                  <CardContent>
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <p className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold">{a.title}</span>
                          <Badge variant={a.target === "ECOLE" ? "primary" : "neutral"}>
                            {a.target === "ECOLE" ? "Toute l’école" : `Classe ${a.schoolClass?.name ?? ""}`}
                            {" · "}
                            {{
                              TOUS: "Tous",
                              ELEVES: "Élèves",
                              PARENTS: "Parents",
                              ENSEIGNANTS: "Enseignants",
                              ADMINISTRATION: "Administration",
                            }[a.audience] ?? "Tous"}
                          </Badge>
                        </p>
                        <p className="mt-1 text-xs text-muted-foreground">Par {a.author.name} · {formatDateTime(a.createdAt)}</p>
                      </div>
                      {canDelete && (
                        <form action={deleteAnnouncement}>
                          <input type="hidden" name="id" value={a.id} />
                          <Button type="submit" variant="ghost" size="sm">Supprimer</Button>
                        </form>
                      )}
                    </div>
                    <p className="mt-3 whitespace-pre-line text-sm">{a.content}</p>
                  </CardContent>
                </Card>
              </li>
            );
          })}
        </ul>
      )}
      <Pagination page={page} pages={Math.ceil(total / PAGE_SIZE)} basePath="/annonces" params={{}} />
    </>
  );
}
