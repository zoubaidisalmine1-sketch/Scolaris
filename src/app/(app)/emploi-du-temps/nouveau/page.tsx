import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/guards";
import { PageHeading } from "@/components/common/page-heading";
import { SlotForm } from "@/components/forms/slot-form";
import { buttonVariants } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export default async function NouveauCours({ searchParams }: { searchParams: { classe?: string } }) {
  const { db } = await requireAdmin();
  const classId = Number(searchParams.classe);
  if (!Number.isInteger(classId)) notFound();

  const klass = await db.schoolClass.findFirst({ where: { id: classId } });
  if (!klass) notFound();

  const assignments = await db.teacherAssignment.findMany({
    where: { classId }, include: { subject: true, teacher: { include: { user: true } } },
  });
  const courses = assignments
    .map((a) => ({ key: `${a.subjectId}-${a.teacherId}`, label: `${a.subject.name} — ${a.teacher.user.name}` }))
    .sort((a, b) => a.label.localeCompare(b.label));

  return (
    <>
      <PageHeading
        title="Ajouter un cours"
        actions={<Link href={`/emploi-du-temps?classe=${classId}`} className={buttonVariants({ variant: "outline" })}>Retour</Link>}
      />
      {courses.length === 0 ? (
        <p className="text-sm text-muted-foreground">Aucun enseignant n’est affecté à cette classe. Affectez-en depuis la page Enseignants (Modifier), puis revenez ici.</p>
      ) : (
        <SlotForm classId={classId} className={klass.name} defaultRoom={klass.room ?? ""} courses={courses} />
      )}
    </>
  );
}
