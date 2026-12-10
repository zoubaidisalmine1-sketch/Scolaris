import Link from "next/link";
import { requireAdmin } from "@/lib/guards";
import { PageHeading } from "@/components/common/page-heading";
import { SubjectForm } from "@/components/forms/subject-form";
import { buttonVariants } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export default async function NouvelleMatiere() {
  const { db } = await requireAdmin();
  const teachers = await db.teacher.findMany({ include: { user: true }, orderBy: { id: "asc" } });

  return (
    <>
      <PageHeading
        title="Nouvelle matière"
        actions={<Link href="/matieres" className={buttonVariants({ variant: "outline" })}>Retour à la liste</Link>}
      />
      <SubjectForm teachers={teachers.map((t) => ({ id: t.id, name: t.user.name }))} />
    </>
  );
}
