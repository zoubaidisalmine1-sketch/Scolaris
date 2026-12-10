import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/guards";
import { PageHeading } from "@/components/common/page-heading";
import { ClassForm } from "@/components/forms/class-form";
import { buttonVariants } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export default async function ModifierClasse({ params }: { params: { id: string } }) {
  const { db } = await requireAdmin();
  const id = Number(params.id);
  if (!Number.isInteger(id)) notFound();

  const [c, teachers] = await Promise.all([
    db.schoolClass.findFirst({ where: { id } }),
    db.teacher.findMany({ include: { user: true }, orderBy: { id: "asc" } }),
  ]);
  if (!c) notFound();

  return (
    <>
      <PageHeading
        title={`Modifier la classe ${c.name}`}
        actions={<Link href="/classes" className={buttonVariants({ variant: "outline" })}>Retour à la liste</Link>}
      />
      <ClassForm
        teachers={teachers.map((t) => ({ id: t.id, name: t.user.name }))}
        klass={{ id: c.id, name: c.name, level: c.level, capacity: c.capacity, mainTeacherId: c.mainTeacherId, room: c.room ?? "" }}
      />
    </>
  );
}
