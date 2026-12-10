import Link from "next/link";
import { notFound } from "next/navigation";
import { requireSession } from "@/lib/session";
import { requireTeacher } from "@/lib/teacher-guards";
import { formatDate, todayInput } from "@/lib/format";
import { buttonVariants, Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { PageHeading } from "@/components/common/page-heading";
import { AttendanceList } from "@/components/attendance/attendance-list";
import { AttendanceForm, type AppelRow } from "@/components/attendance/attendance-form";

export const dynamic = "force-dynamic";

type SP = { cours?: string; date?: string; vue?: string; q?: string; classe?: string; eleve?: string; statut?: string; du?: string; au?: string; page?: string };

export default async function AbsencesPage({ searchParams }: { searchParams: SP }) {
  const user = await requireSession();
  if (user.schoolId == null || user.role === "SUPER_ADMIN") notFound();

  // Enseignant : faire l'appel (ou consulter son historique). Tous les autres rôles : lecture seule.
  if (user.role === "TEACHER" && searchParams.vue !== "historique") return <TeacherAppel searchParams={searchParams} />;

  const isTeacher = user.role === "TEACHER";
  return (
    <>
      <PageHeading
        title="Absences"
        subtitle={
          user.role === "PARENT" ? "Les absences de vos enfants."
          : user.role === "STUDENT" ? "Vos absences."
          : isTeacher ? "Historique des absences que vous avez saisies."
          : "Suivi des absences de l’école."
        }
        actions={isTeacher && <Link href="/absences" className={buttonVariants()}>Faire l’appel</Link>}
      />
      <AttendanceList user={user} mode="ABSENCES" searchParams={searchParams} basePath="/absences" />
    </>
  );
}

async function TeacherAppel({ searchParams }: { searchParams: SP }) {
  const { db, teacher } = await requireTeacher();

  const assignments = await db.teacherAssignment.findMany({
    where: { teacherId: teacher.id },
    include: { schoolClass: true, subject: true },
  });
  const courses = assignments
    .map((a) => ({ key: `${a.classId}-${a.subjectId}`, classId: a.classId, subjectId: a.subjectId, label: `${a.schoolClass.name} — ${a.subject.name}` }))
    .sort((a, b) => a.label.localeCompare(b.label));

  const today = todayInput();
  const date = /^\d{4}-\d{2}-\d{2}$/.test(searchParams.date ?? "") && searchParams.date! <= today ? searchParams.date! : today;
  const course = courses.find((c) => c.key === searchParams.cours);

  let students: { id: number; firstName: string; lastName: string; matricule: string }[] = [];
  let rows: AppelRow[] = [];
  let lockedBy: string | null = null;

  if (course) {
    students = await db.student.findMany({
      where: { classId: course.classId, status: "ACTIF" },
      orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
      select: { id: true, firstName: true, lastName: true, matricule: true },
    });
    const existing = await db.attendance.findMany({
      where: { classId: course.classId, subjectId: course.subjectId, date: new Date(`${date}T00:00:00.000Z`), studentId: { in: students.map((s) => s.id) } },
      include: { teacher: { include: { user: true } } },
    });
    const other = existing.find((a) => a.teacherId !== teacher.id);
    if (other) lockedBy = other.teacher.user.name;

    const byStudent = new Map(existing.map((a) => [a.studentId, a]));
    rows = students.map((s) => {
      const a = byStudent.get(s.id);
      return {
        id: s.id,
        name: `${s.lastName} ${s.firstName}`,
        matricule: s.matricule,
        status: !a || a.status === "PRESENT" ? "PRESENT" : a.status === "RETARD" ? "RETARD" : "ABSENT",
        justified: a?.status === "ABSENT_JUSTIFIE",
        minutes: a?.lateMinutes ? String(a.lateMinutes) : "",
        reason: a?.reason ?? "",
      };
    });
  }

  return (
    <>
      <PageHeading
        title="Faire l’appel"
        subtitle="Choisissez la classe, la matière et la date, puis marquez la présence de chaque élève."
        actions={<Link href="/absences?vue=historique" className={buttonVariants({ variant: "outline" })}>Historique</Link>}
      />

      <Card className="mb-4">
        <CardContent>
          {courses.length === 0 ? (
            <p className="text-sm text-muted-foreground">Aucune classe ne vous est affectée pour le moment. Contactez l’administration de votre école.</p>
          ) : (
            <form method="get" className="flex flex-wrap items-end gap-3">
              <div className="min-w-[240px] flex-1">
                <label htmlFor="cours" className="mb-1.5 block text-sm font-medium">Classe et matière</label>
                <Select id="cours" name="cours" defaultValue={course?.key ?? ""}>
                  <option value="">Choisir…</option>
                  {courses.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}
                </Select>
              </div>
              <div className="w-44">
                <label htmlFor="date" className="mb-1.5 block text-sm font-medium">Date</label>
                <Input id="date" name="date" type="date" max={today} defaultValue={date} />
              </div>
              <Button type="submit">Afficher la liste</Button>
            </form>
          )}
        </CardContent>
      </Card>

      {course && (
        <Card>
          <CardContent>
            <h2 className="mb-1 text-[15px] font-semibold">{course.label}</h2>
            <p className="mb-4 text-sm text-muted-foreground">Appel du {formatDate(new Date(`${date}T00:00:00.000Z`))}</p>

            {lockedBy ? (
              <p className="rounded-xl bg-warning/15 px-3 py-2.5 text-sm text-warning-foreground">
                Cet appel a déjà été saisi par {lockedBy} : vous ne pouvez pas le modifier.
              </p>
            ) : rows.length === 0 ? (
              <p className="text-sm text-muted-foreground">Aucun élève actif dans cette classe.</p>
            ) : (
              <AttendanceForm key={`${course.key}-${date}`} classId={course.classId} subjectId={course.subjectId} date={date} rows={rows} />
            )}
          </CardContent>
        </Card>
      )}
    </>
  );
}
