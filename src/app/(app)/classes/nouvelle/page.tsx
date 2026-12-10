import Link from "next/link";
import { requireAdmin } from "@/lib/guards";
import { PageHeading } from "@/components/common/page-heading";
import { ClassForm } from "@/components/forms/class-form";
import { buttonVariants } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export default async function NouvelleClasse() {
  const { db } = await requireAdmin();
  const teachers = await db.teacher.findMany({ include: { user: true }, orderBy: { id: "asc" } });

  return (
    <>
      <PageHeading
        title="Nouvelle classe"
        actions={<Link href="/classes" className={buttonVariants({ variant: "outline" })}>Retour à la liste</Link>}
      />
      <ClassForm teachers={teachers.map((t) => ({ id: t.id, name: t.user.name }))} />
    </>
  );
}
