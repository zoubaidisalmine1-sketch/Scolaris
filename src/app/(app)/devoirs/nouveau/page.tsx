import Link from "next/link";
import { requireTeacher } from "@/lib/teacher-guards";
import { todayInput } from "@/lib/format";
import { PageHeading } from "@/components/common/page-heading";
import { HomeworkForm } from "@/components/forms/homework-form";
import { buttonVariants } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export default async function NouveauDevoir() {
  const { db, teacher } = await requireTeacher(); // l'Admin est en lecture seule : « Introuvable »
  const assignments = await db.teacherAssignment.findMany({ where: { teacherId: teacher.id }, include: { schoolClass: true, subject: true } });
  const courses = assignments
    .map((a) => ({ key: `${a.classId}-${a.subjectId}`, label: `${a.schoolClass.name} — ${a.subject.name}` }))
    .sort((a, b) => a.label.localeCompare(b.label));

  return (
    <>
      <PageHeading
        title="Nouveau devoir"
        actions={<Link href="/devoirs" className={buttonVariants({ variant: "outline" })}>Retour à la liste</Link>}
      />
      <HomeworkForm courses={courses} today={todayInput()} />
    </>
  );
}
