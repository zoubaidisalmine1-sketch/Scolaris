import Link from "next/link";
import { requireAdmin } from "@/lib/guards";
import { PageHeading } from "@/components/common/page-heading";
import { StudentForm } from "@/components/forms/student-form";
import { buttonVariants } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export default async function NouvelEleve() {
  const { db } = await requireAdmin();
  const [classes, parents] = await Promise.all([
    db.schoolClass.findMany({ orderBy: { name: "asc" }, include: { _count: { select: { students: true } } } }),
    db.parent.findMany({ include: { user: true }, orderBy: { id: "asc" } }),
  ]);

  return (
    <>
      <PageHeading
        title="Nouvel élève"
        subtitle="Rattachez un parent. Si vous choisissez une classe, l’inscription démarrera en attente et sera confirmée après le paiement complet d’une échéance de scolarité."
        actions={<Link href="/eleves" className={buttonVariants({ variant: "outline" })}>Retour à la liste</Link>}
      />
      <StudentForm
        classes={classes.map((c) => ({ id: c.id, name: c.name, capacity: c.capacity, count: c._count.students }))}
        parents={parents.map((p) => ({ id: p.id, name: p.user.name, phone: p.phone }))}
      />
    </>
  );
}
