import Link from "next/link";
import { notFound } from "next/navigation";
import { requireSession } from "@/lib/session";
import { scopedDb } from "@/lib/scoped-db";
import { teacherClassIds } from "@/lib/teacher-access";
import { PageHeading } from "@/components/common/page-heading";
import { AnnouncementForm } from "@/components/forms/announcement-form";
import { buttonVariants } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export default async function NouvelleAnnonce() {
  const user = await requireSession();
  if (user.schoolId == null || (user.role !== "ADMIN" && user.role !== "TEACHER")) notFound();
  const db = scopedDb(user.schoolId);

  let targets: { value: string; label: string }[] = [];
  let audiences: { value: string; label: string }[] = [];
  if (user.role === "ADMIN") {
    const classes = await db.schoolClass.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } });
    targets = [{ value: "ECOLE", label: "Toute l’école" }, ...classes.map((c) => ({ value: `CLASSE-${c.id}`, label: `Classe ${c.name}` }))];
    audiences = [
      { value: "TOUS", label: "Tout le public de la portée choisie" },
      { value: "ELEVES", label: "Élèves uniquement" },
      { value: "PARENTS", label: "Parents uniquement" },
      { value: "ENSEIGNANTS", label: "Enseignants uniquement" },
      { value: "ADMINISTRATION", label: "Administration de l’école uniquement" },
    ];
  } else {
    const teacher = await db.teacher.findFirst({ where: { userId: Number(user.id) } });
    const ids = teacher ? await teacherClassIds(db, teacher.id) : [];
    const classes = await db.schoolClass.findMany({ where: { id: { in: ids } }, orderBy: { name: "asc" }, select: { id: true, name: true } });
    targets = classes.map((c) => ({ value: `CLASSE-${c.id}`, label: `Classe ${c.name}` }));
    audiences = [
      { value: "TOUS", label: "Élèves et parents de la classe" },
      { value: "ELEVES", label: "Élèves uniquement" },
      { value: "PARENTS", label: "Parents uniquement" },
    ];
  }

  return (
    <>
      <PageHeading
        title="Nouvelle annonce"
        actions={<Link href="/annonces" className={buttonVariants({ variant: "outline" })}>Retour aux annonces</Link>}
      />
      {targets.length === 0 ? (
        <p className="text-sm text-muted-foreground">Aucune classe ne vous est affectée : vous ne pouvez pas encore publier d’annonce.</p>
      ) : (
        <AnnouncementForm targets={targets} audiences={audiences} />
      )}
    </>
  );
}
