import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/guards";
import { PageHeading } from "@/components/common/page-heading";
import { SubjectForm } from "@/components/forms/subject-form";
import { buttonVariants } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export default async function ModifierMatiere({ params }: { params: { id: string } }) {
  const { db } = await requireAdmin();
  const id = Number(params.id);
  if (!Number.isInteger(id)) notFound();

  const [s, teachers] = await Promise.all([
    db.subject.findFirst({ where: { id } }),
    db.teacher.findMany({ include: { user: true }, orderBy: { id: "asc" } }),
  ]);
  if (!s) notFound();

  return (
    <>
      <PageHeading
        title={`Modifier ${s.name}`}
        actions={<Link href="/matieres" className={buttonVariants({ variant: "outline" })}>Retour à la liste</Link>}
      />
      <SubjectForm
        teachers={teachers.map((t) => ({ id: t.id, name: t.user.name }))}
        subject={{ id: s.id, name: s.name, coefficient: s.coefficient, teacherId: s.teacherId }}
      />
    </>
  );
}
