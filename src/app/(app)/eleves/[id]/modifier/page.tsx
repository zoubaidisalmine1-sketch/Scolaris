import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/guards";
import { toInputDate } from "@/lib/format";
import { PageHeading } from "@/components/common/page-heading";
import { StudentForm } from "@/components/forms/student-form";
import { buttonVariants } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export default async function ModifierEleve({ params }: { params: { id: string } }) {
  const { db } = await requireAdmin();
  const id = Number(params.id);
  if (!Number.isInteger(id)) notFound();

  const [s, classes, parents] = await Promise.all([
    db.student.findFirst({ where: { id }, include: { parent: true } }),
    db.schoolClass.findMany({ orderBy: { name: "asc" }, include: { _count: { select: { students: true } } } }),
    db.parent.findMany({ include: { user: true }, orderBy: { id: "asc" } }),
  ]);
  if (!s) notFound();

  return (
    <>
      <PageHeading
        title={`Modifier ${s.firstName} ${s.lastName}`}
        actions={<Link href={`/eleves/${s.id}`} className={buttonVariants({ variant: "outline" })}>Retour à la fiche</Link>}
      />
      <StudentForm
        classes={classes.map((c) => ({ id: c.id, name: c.name, capacity: c.capacity, count: c._count.students }))}
        parents={parents.map((p) => ({ id: p.id, name: p.user.name, phone: p.phone }))}
        student={{
          id: s.id, matricule: s.matricule, firstName: s.firstName, lastName: s.lastName,
          birthDate: toInputDate(s.birthDate), gender: s.gender ?? "", classId: s.classId, parentId: s.parentId,
          parentPhone: s.parent?.phone ?? "", status: s.status,
        }}
      />
    </>
  );
}
