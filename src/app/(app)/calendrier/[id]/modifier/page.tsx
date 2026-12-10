import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/guards";
import { deleteEvent } from "@/app/actions/calendar";
import { toInputDate } from "@/lib/format";
import { PageHeading } from "@/components/common/page-heading";
import { EventForm } from "@/components/forms/event-form";
import { Button, buttonVariants } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export default async function ModifierEvenement({ params }: { params: { id: string } }) {
  const { db } = await requireAdmin();
  const id = Number(params.id);
  if (!Number.isInteger(id)) notFound();

  const [e, classes] = await Promise.all([
    db.calendarEvent.findFirst({ where: { id } }),
    db.schoolClass.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);
  if (!e) notFound();

  return (
    <>
      <PageHeading
        title={`Modifier ${e.title}`}
        actions={
          <>
            <Link href="/calendrier" className={buttonVariants({ variant: "outline" })}>Retour au calendrier</Link>
            <form action={deleteEvent}>
              <input type="hidden" name="id" value={e.id} />
              <Button type="submit" variant="danger">Supprimer</Button>
            </form>
          </>
        }
      />
      <EventForm
        classes={classes}
        event={{ id: e.id, title: e.title, type: e.type, start: toInputDate(e.start), end: toInputDate(e.end), classId: e.classId, description: e.description ?? "" }}
      />
    </>
  );
}
