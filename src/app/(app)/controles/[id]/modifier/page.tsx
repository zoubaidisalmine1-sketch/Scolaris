import Link from "next/link";
import { notFound } from "next/navigation";
import { requireTeacher } from "@/lib/teacher-guards";
import { todayInput, toInputDate } from "@/lib/format";
import { PageHeading } from "@/components/common/page-heading";
import { EvaluationForm } from "@/components/forms/evaluation-form";
import { buttonVariants } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export default async function ModifierEvaluation({ params }: { params: { id: string } }) {
  const { db, teacher } = await requireTeacher();
  const id = Number(params.id);
  if (!Number.isInteger(id)) notFound();

  // Seul l'enseignant qui a créé l'évaluation peut la modifier.
  const c = await db.control.findFirst({ where: { id, teacherId: teacher.id }, include: { schoolClass: true, subject: true } });
  if (!c) notFound();
  const key = `${c.classId}-${c.subjectId}`;

  return (
    <>
      <PageHeading
        title={`Modifier ${c.title}`}
        actions={<Link href="/controles" className={buttonVariants({ variant: "outline" })}>Retour à la liste</Link>}
      />
      <EvaluationForm
        courses={[{ key, label: `${c.schoolClass.name} — ${c.subject.name}` }]}
        today={todayInput()}
        evaluation={{
          id: c.id, cours: key, title: c.title, type: c.type, date: toInputDate(c.date),
          durationMin: c.durationMin, coefficient: c.coefficient,
        }}
      />
    </>
  );
}
