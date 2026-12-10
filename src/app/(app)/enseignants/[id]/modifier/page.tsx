import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/guards";
import { PageHeading } from "@/components/common/page-heading";
import { TeacherForm } from "@/components/forms/teacher-form";
import { buttonVariants } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export default async function ModifierEnseignant({ params }: { params: { id: string } }) {
  const { db } = await requireAdmin();
  const id = Number(params.id);
  if (!Number.isInteger(id)) notFound();

  const [t, subjects, classes] = await Promise.all([
    db.teacher.findFirst({ where: { id }, include: { user: true, subjectLinks: true, assignments: true } }),
    db.subject.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
    db.schoolClass.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);
  if (!t) notFound();

  const [fallbackFirst, ...fallbackRest] = t.user.name.split(" ");

  return (
    <>
      <PageHeading
        title={`Modifier ${t.user.name}`}
        actions={<Link href="/enseignants" className={buttonVariants({ variant: "outline" })}>Retour à la liste</Link>}
      />
      <TeacherForm
        subjects={subjects}
        classes={classes}
        teacher={{
          id: t.id,
          firstName: t.firstName ?? fallbackFirst,
          lastName: t.lastName ?? fallbackRest.join(" "),
          email: t.user.email,
          phone: t.phone ?? "",
          subjectIds: t.subjectLinks.map((l) => l.subjectId),
          classIds: Array.from(new Set(t.assignments.map((a) => a.classId))),
        }}
      />
    </>
  );
}
