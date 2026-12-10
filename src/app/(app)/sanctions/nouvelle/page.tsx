import Link from "next/link";
import { requireTeacher } from "@/lib/teacher-guards";
import { studentScope } from "@/lib/student-access";
import { todayInput } from "@/lib/format";
import { PageHeading } from "@/components/common/page-heading";
import { SanctionForm } from "@/components/forms/sanction-form";
import { buttonVariants } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export default async function NouvelleSanction() {
  const { user, db } = await requireTeacher(); // l'Admin est en lecture seule : « Introuvable »
  const scope = await studentScope(user, db);
  const students = await db.student.findMany({
    where: { AND: [scope ?? { id: -1 }, { status: "ACTIF" }] },
    include: { schoolClass: true },
    orderBy: [{ classId: "asc" }, { lastName: "asc" }, { firstName: "asc" }],
  });

  return (
    <>
      <PageHeading
        title="Nouvelle sanction"
        subtitle="Vous pouvez sanctionner uniquement les élèves de vos classes."
        actions={<Link href="/sanctions" className={buttonVariants({ variant: "outline" })}>Retour à la liste</Link>}
      />
      <SanctionForm
        today={todayInput()}
        students={students.map((s) => ({ id: s.id, label: `${s.lastName} ${s.firstName} — ${s.schoolClass?.name ?? "sans classe"}` }))}
      />
    </>
  );
}
