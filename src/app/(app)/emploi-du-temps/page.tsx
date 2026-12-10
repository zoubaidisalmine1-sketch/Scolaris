import Link from "next/link";
import { notFound } from "next/navigation";
import { requireSession } from "@/lib/session";
import { scopedDb } from "@/lib/scoped-db";
import { studentScope } from "@/lib/student-access";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Select } from "@/components/ui/select";
import { PageHeading } from "@/components/common/page-heading";
import { Timetable, type Slot } from "@/components/schedule/timetable";

export const dynamic = "force-dynamic";

export default async function EmploiDuTempsPage({ searchParams }: { searchParams: { classe?: string; eleve?: string } }) {
  const user = await requireSession();
  if (user.schoolId == null || user.role === "SUPER_ADMIN") notFound();
  const db = scopedDb(user.schoolId);

  const include = { subject: true, schoolClass: true, teacher: { include: { user: true } } } as const;
  const toSlot = (s: { id: number; dayOfWeek: number; startTime: string; endTime: string; room: string | null; subject: { name: string }; schoolClass: { name: string }; teacher: { user: { name: string } } }): Slot => ({
    id: s.id, dayOfWeek: s.dayOfWeek, startTime: s.startTime, endTime: s.endTime, room: s.room,
    subject: s.subject.name, teacher: s.teacher.user.name, className: s.schoolClass.name,
  });

  /* ---------------- Admin : crée et publie l'emploi du temps de chaque classe ---------------- */
  if (user.role === "ADMIN") {
    const classes = await db.schoolClass.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } });
    const klass = classes.find((c) => c.id === Number(searchParams.classe)) ?? classes[0];
    const slots = klass ? await db.schedule.findMany({ where: { classId: klass.id }, include }) : [];

    return (
      <>
        <PageHeading
          title="Emploi du temps"
          subtitle="Choisissez une classe, puis ajoutez ou modifiez ses cours."
          actions={klass && <Link href={`/emploi-du-temps/nouveau?classe=${klass.id}`} className={buttonVariants()}>Ajouter un cours</Link>}
        />
        <Card className="mb-4">
          <CardContent>
            <form method="get" className="flex flex-wrap items-end gap-3">
              <div className="w-48">
                <label htmlFor="classe" className="mb-1.5 block text-sm font-medium">Classe</label>
                <Select id="classe" name="classe" defaultValue={klass ? String(klass.id) : ""}>
                  {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </Select>
              </div>
              <Button type="submit" variant="outline">Afficher</Button>
            </form>
          </CardContent>
        </Card>
        {klass ? <Timetable slots={slots.map(toSlot)} show="teacher" editable /> : <p className="text-sm text-muted-foreground">Aucune classe. Créez d’abord une classe.</p>}
      </>
    );
  }

  /* ---------------- Enseignant : SON emploi du temps, toutes classes confondues ---------------- */
  if (user.role === "TEACHER") {
    const teacher = await db.teacher.findFirst({ where: { userId: Number(user.id) } });
    const slots = await db.schedule.findMany({ where: { teacherId: teacher?.id ?? -1 }, include });
    return (
      <>
        <PageHeading title="Mon emploi du temps" subtitle="Vos cours de la semaine, dans toutes vos classes." />
        <Timetable slots={slots.map(toSlot)} show="class" editable={false} />
      </>
    );
  }

  /* ---------------- Parent / Élève : l'emploi du temps de la classe de l'enfant ---------------- */
  const scope = await studentScope(user, db);
  if (!scope) notFound();
  const kids = await db.student.findMany({ where: scope, include: { schoolClass: true }, orderBy: [{ lastName: "asc" }, { firstName: "asc" }] });
  const kid = kids.find((k) => k.id === Number(searchParams.eleve)) ?? kids[0];
  const slots = kid?.classId ? await db.schedule.findMany({ where: { classId: kid.classId }, include }) : [];

  return (
    <>
      <PageHeading
        title="Emploi du temps"
        subtitle={kid?.schoolClass ? `Classe ${kid.schoolClass.name}` : "Aucune classe"}
      />
      {kids.length > 1 && (
        <Card className="mb-4">
          <CardContent>
            <form method="get" className="flex flex-wrap items-end gap-3">
              <div className="w-52">
                <label htmlFor="eleve" className="mb-1.5 block text-sm font-medium">Enfant</label>
                <Select id="eleve" name="eleve" defaultValue={kid ? String(kid.id) : ""}>
                  {kids.map((k) => <option key={k.id} value={k.id}>{k.firstName} {k.lastName}</option>)}
                </Select>
              </div>
              <Button type="submit" variant="outline">Afficher</Button>
            </form>
          </CardContent>
        </Card>
      )}
      <Timetable slots={slots.map(toSlot)} show="teacher" editable={false} />
    </>
  );
}
