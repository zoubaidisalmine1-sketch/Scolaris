import Link from "next/link";
import { notFound } from "next/navigation";
import { requireTeacher } from "@/lib/teacher-guards";
import { todayInput, toInputDate } from "@/lib/format";
import { PageHeading } from "@/components/common/page-heading";
import { HomeworkForm } from "@/components/forms/homework-form";
import { buttonVariants } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export default async function ModifierDevoir({ params }: { params: { id: string } }) {
  const { db, teacher } = await requireTeacher();
  const id = Number(params.id);
  if (!Number.isInteger(id)) notFound();

  // Seul l'enseignant qui l'a publié peut modifier un devoir.
  const h = await db.homework.findFirst({ where: { id, teacherId: teacher.id }, include: { schoolClass: true, subject: true } });
  if (!h) notFound();
  const key = `${h.classId}-${h.subjectId}`;

  return (
    <>
      <PageHeading
        title={`Modifier ${h.title}`}
        actions={<Link href="/devoirs" className={buttonVariants({ variant: "outline" })}>Retour à la liste</Link>}
      />
      <HomeworkForm
        courses={[{ key, label: `${h.schoolClass.name} — ${h.subject.name}` }]}
        today={todayInput()}
        homework={{ id: h.id, cours: key, title: h.title, instructions: h.instructions, dueDate: toInputDate(h.dueDate), dueTime: h.dueTime, fileName: h.fileName }}
      />
    </>
  );
}
