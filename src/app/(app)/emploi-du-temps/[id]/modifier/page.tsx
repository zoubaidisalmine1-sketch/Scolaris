import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/guards";
import { deleteSlot } from "@/app/actions/schedule";
import { PageHeading } from "@/components/common/page-heading";
import { SlotForm } from "@/components/forms/slot-form";
import { Button, buttonVariants } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export default async function ModifierCours({ params }: { params: { id: string } }) {
  const { db } = await requireAdmin();
  const id = Number(params.id);
  if (!Number.isInteger(id)) notFound();

  const slot = await db.schedule.findFirst({ where: { id }, include: { schoolClass: true } });
  if (!slot) notFound();

  const assignments = await db.teacherAssignment.findMany({
    where: { classId: slot.classId }, include: { subject: true, teacher: { include: { user: true } } },
  });
  const courses = assignments
    .map((a) => ({ key: `${a.subjectId}-${a.teacherId}`, label: `${a.subject.name} — ${a.teacher.user.name}` }))
    .sort((a, b) => a.label.localeCompare(b.label));

  return (
    <>
      <PageHeading
        title="Modifier le cours"
        actions={
          <>
            <Link href={`/emploi-du-temps?classe=${slot.classId}`} className={buttonVariants({ variant: "outline" })}>Retour</Link>
            <form action={deleteSlot}>
              <input type="hidden" name="id" value={slot.id} />
              <Button type="submit" variant="danger">Supprimer</Button>
            </form>
          </>
        }
      />
      <SlotForm
        classId={slot.classId} className={slot.schoolClass.name} defaultRoom={slot.schoolClass.room ?? ""} courses={courses}
        slot={{ id: slot.id, cours: `${slot.subjectId}-${slot.teacherId}`, dayOfWeek: slot.dayOfWeek, startTime: slot.startTime, endTime: slot.endTime, room: slot.room ?? "" }}
      />
    </>
  );
}
