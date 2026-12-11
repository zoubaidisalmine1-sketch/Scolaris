import Link from "next/link";
import { requireAdmin } from "@/lib/guards";
import { currentSchoolYear, schoolYearOptions } from "@/lib/school-year";
import { todayInput } from "@/lib/format";
import { PageHeading } from "@/components/common/page-heading";
import { EnrollmentForm } from "@/components/forms/enrollment-form";
import { buttonVariants } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export default async function NouvelleInscription() {
  const { db } = await requireAdmin();
  const [students, classes] = await Promise.all([
    db.student.findMany({ where: { status: "ACTIF" }, orderBy: [{ lastName: "asc" }, { firstName: "asc" }] }),
    db.schoolClass.findMany({ orderBy: { name: "asc" }, include: { _count: { select: { students: true } } } }),
  ]);

  return (
    <>
      <PageHeading
        title="Nouvelle inscription"
        subtitle="Une nouvelle inscription commence en attente et passe automatiquement à « Inscrit » après le paiement complet d’une échéance de scolarité correspondant à un semestre."
        actions={<Link href="/inscriptions" className={buttonVariants({ variant: "outline" })}>Retour à la liste</Link>}
      />
      <EnrollmentForm
        students={students.map((s) => ({ id: s.id, label: `${s.lastName} ${s.firstName} (${s.matricule})` }))}
        classes={classes.map((c) => ({ id: c.id, name: c.name, capacity: c.capacity, count: c._count.students }))}
        years={schoolYearOptions()} defaultYear={currentSchoolYear()} today={todayInput()}
      />
    </>
  );
}
