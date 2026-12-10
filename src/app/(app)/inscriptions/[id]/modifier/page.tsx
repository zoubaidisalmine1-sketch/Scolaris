import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/guards";
import { currentSchoolYear, schoolYearOptions } from "@/lib/school-year";
import { toInputDate, todayInput } from "@/lib/format";
import { PageHeading } from "@/components/common/page-heading";
import { EnrollmentForm } from "@/components/forms/enrollment-form";
import { buttonVariants } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export default async function ModifierInscription({ params }: { params: { id: string } }) {
  const { db } = await requireAdmin();
  const id = Number(params.id);
  if (!Number.isInteger(id)) notFound();

  const [enrollment, classes] = await Promise.all([
    db.enrollment.findFirst({ where: { id }, include: { student: true } }),
    db.schoolClass.findMany({ orderBy: { name: "asc" }, include: { _count: { select: { students: true } } } }),
  ]);
  if (!enrollment) notFound();
  const s = enrollment.student;

  return (
    <>
      <PageHeading
        title="Modifier l’inscription"
        actions={<Link href="/inscriptions" className={buttonVariants({ variant: "outline" })}>Retour à la liste</Link>}
      />
      <EnrollmentForm
        students={[{ id: s.id, label: `${s.lastName} ${s.firstName} (${s.matricule})` }]}
        classes={classes.map((c) => ({ id: c.id, name: c.name, capacity: c.capacity, count: c._count.students }))}
        years={Array.from(new Set([...schoolYearOptions(), enrollment.schoolYear])).sort()}
        defaultYear={currentSchoolYear()} today={todayInput()}
        enrollment={{
          id: enrollment.id, studentId: enrollment.studentId, classId: enrollment.classId,
          schoolYear: enrollment.schoolYear, enrolledAt: toInputDate(enrollment.enrolledAt), status: enrollment.status,
        }}
      />
    </>
  );
}
