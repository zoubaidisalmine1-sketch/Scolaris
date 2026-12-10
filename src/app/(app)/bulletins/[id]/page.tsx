import Link from "next/link";
import { notFound } from "next/navigation";
import { requireSession } from "@/lib/session";
import { scopedDb } from "@/lib/scoped-db";
import { studentScope } from "@/lib/student-access";
import { buildBulletin } from "@/lib/bulletin";
import { parseTrimester, TRIMESTERS } from "@/lib/trimester";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { PageHeading } from "@/components/common/page-heading";
import { BulletinView } from "@/components/bulletin/bulletin-view";
import { BulletinPdfButton } from "@/components/bulletin/bulletin-pdf-button";

export const dynamic = "force-dynamic";

export default async function BulletinPage({ params, searchParams }: { params: { id: string }; searchParams: { t?: string } }) {
  const user = await requireSession();
  if (user.schoolId == null || !["ADMIN", "PARENT", "STUDENT"].includes(user.role)) notFound();
  const id = Number(params.id);
  if (!Number.isInteger(id)) notFound();

  const db = scopedDb(user.schoolId);
  const scope = await studentScope(user, db);
  if (!scope) notFound();

  // Autre école, autre enfant, autre élève : « Introuvable ».
  const student = await db.student.findFirst({ where: { AND: [{ id }, scope] } });
  if (!student) notFound();

  const trimester = parseTrimester(searchParams.t);
  const bulletin = await buildBulletin(db, user.schoolName ?? "", student.id, trimester);

  return (
    <>
      <PageHeading
        title={`Bulletin de ${student.firstName} ${student.lastName}`}
        actions={
          <>
            {user.role !== "STUDENT" && (
              <Link href="/bulletins" className={buttonVariants({ variant: "outline" })}>Retour</Link>
            )}
            {bulletin && <BulletinPdfButton bulletin={bulletin} />}
          </>
        }
      />

      <div className="mb-4 flex flex-wrap gap-2">
        {TRIMESTERS.map((t) => (
          <Link key={t.value} href={`/bulletins/${student.id}?t=${t.value}`} className={buttonVariants({ variant: t.value === trimester ? "default" : "outline", size: "sm" })}>
            {t.label}
          </Link>
        ))}
      </div>

      {bulletin ? (
        <BulletinView b={bulletin} />
      ) : (
        <Card><CardContent><p className="py-8 text-center text-sm text-muted-foreground">Cet élève n’est dans aucune classe : aucun bulletin à afficher.</p></CardContent></Card>
      )}
    </>
  );
}
