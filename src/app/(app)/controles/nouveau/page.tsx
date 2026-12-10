import Link from "next/link";
import { requireTeacher } from "@/lib/teacher-guards";
import { todayInput } from "@/lib/format";
import { PageHeading } from "@/components/common/page-heading";
import { EvaluationForm } from "@/components/forms/evaluation-form";
import { buttonVariants } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export default async function NouvelleEvaluation() {
  const { db, teacher } = await requireTeacher(); // l'Admin est en lecture seule : « Introuvable »
  const assignments = await db.teacherAssignment.findMany({
    where: { teacherId: teacher.id },
    include: { schoolClass: true, subject: true },
  });
  const courses = assignments
    .map((a) => ({ key: `${a.classId}-${a.subjectId}`, label: `${a.schoolClass.name} — ${a.subject.name}` }))
    .sort((a, b) => a.label.localeCompare(b.label));

  return (
    <>
      <PageHeading
        title="Nouvelle évaluation"
        subtitle="Après la création, vous passez directement à la saisie des notes."
        actions={<Link href="/controles" className={buttonVariants({ variant: "outline" })}>Retour à la liste</Link>}
      />
      <EvaluationForm courses={courses} today={todayInput()} />
    </>
  );
}
