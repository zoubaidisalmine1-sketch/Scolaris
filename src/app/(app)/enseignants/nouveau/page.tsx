import Link from "next/link";
import { requireAdmin } from "@/lib/guards";
import { PageHeading } from "@/components/common/page-heading";
import { TeacherForm } from "@/components/forms/teacher-form";
import { buttonVariants } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export default async function NouvelEnseignant() {
  const { db } = await requireAdmin();
  const [subjects, classes] = await Promise.all([
    db.subject.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
    db.schoolClass.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);

  return (
    <>
      <PageHeading
        title="Nouvel enseignant"
        subtitle="Un compte de connexion est créé en même temps."
        actions={<Link href="/enseignants" className={buttonVariants({ variant: "outline" })}>Retour à la liste</Link>}
      />
      <TeacherForm subjects={subjects} classes={classes} />
    </>
  );
}
