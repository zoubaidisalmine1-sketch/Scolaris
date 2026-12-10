import Link from "next/link";
import { requireAdmin } from "@/lib/guards";
import { PageHeading } from "@/components/common/page-heading";
import { ChargeForm } from "@/components/forms/charge-form";
import { buttonVariants } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export default async function NouvelleEcheance() {
  const { db } = await requireAdmin();
  const [classes, students] = await Promise.all([
    db.schoolClass.findMany({ orderBy: { name: "asc" }, include: { _count: { select: { students: true } } } }),
    db.student.findMany({ where: { status: "ACTIF", parentId: { not: null } }, include: { schoolClass: true }, orderBy: [{ lastName: "asc" }, { firstName: "asc" }] }),
  ]);

  return (
    <>
      <PageHeading
        title="Nouvelle échéance"
        subtitle="Scolarité, cantine, transport ou activité, pour un élève ou pour toute une classe."
        actions={<Link href="/paiements" className={buttonVariants({ variant: "outline" })}>Retour aux paiements</Link>}
      />
      <ChargeForm
        classes={classes.map((c) => ({ id: c.id, name: c.name, count: c._count.students }))}
        students={students.map((s) => ({ id: s.id, label: `${s.lastName} ${s.firstName} — ${s.schoolClass?.name ?? "sans classe"}` }))}
      />
    </>
  );
}
