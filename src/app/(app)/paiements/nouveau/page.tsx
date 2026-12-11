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
    db.student.findMany({
      where: { status: "ACTIF", parentId: { not: null } },
      include: {
        schoolClass: true,
        enrollments: {
          where: { status: "EN_ATTENTE" },
          orderBy: { schoolYear: "desc" },
          include: { schoolClass: true },
        },
      },
      orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
    }),
  ]);

  return (
    <>
      <PageHeading
        title="Nouvelle échéance"
        subtitle="Les montants des semestres de scolarité sont fixés selon le niveau. Un paiement partiel ou complet reste saisi manuellement par l’admin."
        actions={<Link href="/paiements" className={buttonVariants({ variant: "outline" })}>Retour aux paiements</Link>}
      />
      <ChargeForm
        classes={classes.map((c) => ({ id: c.id, name: c.name, level: c.level, count: c._count.students }))}
        students={students.map((s) => {
          const pendingClass = s.enrollments[0]?.schoolClass;
          const schoolClass = s.schoolClass ?? pendingClass;
          return {
            id: s.id,
            label: `${s.lastName} ${s.firstName} — ${schoolClass?.name ?? "sans classe"}`,
            level: schoolClass?.level ?? null,
            pendingLevels: s.enrollments.map((enrollment) => ({ schoolYear: enrollment.schoolYear, level: enrollment.schoolClass.level })),
          };
        })}
      />
    </>
  );
}
