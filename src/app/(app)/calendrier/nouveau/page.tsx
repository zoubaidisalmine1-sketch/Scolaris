import Link from "next/link";
import { requireAdmin } from "@/lib/guards";
import { PageHeading } from "@/components/common/page-heading";
import { EventForm } from "@/components/forms/event-form";
import { buttonVariants } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export default async function NouvelEvenement() {
  const { db } = await requireAdmin();
  const classes = await db.schoolClass.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } });

  return (
    <>
      <PageHeading
        title="Nouvel événement"
        actions={<Link href="/calendrier" className={buttonVariants({ variant: "outline" })}>Retour au calendrier</Link>}
      />
      <EventForm classes={classes} />
    </>
  );
}
