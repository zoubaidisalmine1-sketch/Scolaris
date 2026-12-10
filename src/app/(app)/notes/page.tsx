import Link from "next/link";
import { notFound } from "next/navigation";
import { requireSession } from "@/lib/session";
import { requireTeacher } from "@/lib/teacher-guards";
import { formatDate } from "@/lib/format";
import { buttonVariants, Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Select } from "@/components/ui/select";
import { PageHeading } from "@/components/common/page-heading";
import { ClassReport } from "@/components/grades/class-report";
import { StudentNotes } from "@/components/grades/student-notes";
import { GradesForm, type GradeRowInput } from "@/components/grades/grades-form";
import { EvalTypeBadge } from "@/components/grades/badges";

export const dynamic = "force-dynamic";

type SP = { cours?: string; eval?: string; vue?: string; classe?: string; t?: string; eleve?: string };

export default async function NotesPage({ searchParams }: { searchParams: SP }) {
  const user = await requireSession();
  if (user.schoolId == null || user.role === "SUPER_ADMIN") notFound();

  if (user.role === "TEACHER") return <TeacherNotes searchParams={searchParams} />;

  if (user.role === "ADMIN") {
    // Lecture seule : l'Admin consulte et supervise, il ne saisit rien.
    return (
      <>
        <PageHeading title="Notes" subtitle="Consultation en lecture seule : les notes sont saisies par les enseignants." />
        <ClassReport user={user} searchParams={searchParams} basePath="/notes" />
      </>
    );
  }

  return (
    <>
      <PageHeading title="Notes" subtitle={user.role === "PARENT" ? "Les notes de vos enfants, sur 20." : "Vos notes, sur 20."} />
      <StudentNotes user={user} searchParams={searchParams} />
    </>
  );
}

async function TeacherNotes({ searchParams }: { searchParams: SP }) {
  const { user, db, teacher } = await requireTeacher();

  if (searchParams.vue === "synthese") {
    return (
      <>
        <PageHeading
          title="Synthèse de mes classes"
          subtitle="Moyennes et classement dans vos matières."
          actions={<Link href="/notes" className={buttonVariants({ variant: "outline" })}>Saisir des notes</Link>}
        />
        <ClassReport user={user} searchParams={searchParams} basePath="/notes" />
      </>
    );
  }

  const assignments = await db.teacherAssignment.findMany({
    where: { teacherId: teacher.id },
    include: { schoolClass: true, subject: true },
  });
  const courses = assignments
    .map((a) => ({ key: `${a.classId}-${a.subjectId}`, classId: a.classId, subjectId: a.subjectId, label: `${a.schoolClass.name} — ${a.subject.name}` }))
    .sort((a, b) => a.label.localeCompare(b.label));
  const course = courses.find((c) => c.key === searchParams.cours);

  // Uniquement MES évaluations : je ne peux pas toucher aux notes d'un autre enseignant.
  const evaluations = course
    ? await db.control.findMany({
        where: { classId: course.classId, subjectId: course.subjectId, teacherId: teacher.id },
        orderBy: { date: "desc" },
        include: { _count: { select: { grades: true } } },
      })
    : [];
  const evaluation = evaluations.find((e) => String(e.id) === searchParams.eval);
  const classSize = course ? await db.student.count({ where: { classId: course.classId, status: "ACTIF" } }) : 0;

  let rows: GradeRowInput[] = [];
  if (course && evaluation && evaluation.date <= new Date()) {
    const students = await db.student.findMany({
      where: { classId: course.classId, status: "ACTIF" },
      orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
      select: { id: true, firstName: true, lastName: true, matricule: true },
    });
    const grades = await db.grade.findMany({ where: { controlId: evaluation.id } });
    const byStudent = new Map(grades.map((g) => [g.studentId, g.value]));
    rows = students.map((s) => ({
      id: s.id, name: `${s.lastName} ${s.firstName}`, matricule: s.matricule,
      value: byStudent.has(s.id) ? String(byStudent.get(s.id)).replace(".", ",") : "",
    }));
  }

  return (
    <>
      <PageHeading
        title="Notes"
        subtitle="Saisie rapide en grille : choisissez la classe et la matière, puis l’évaluation."
        actions={
          <>
            <Link href="/notes?vue=synthese" className={buttonVariants({ variant: "outline" })}>Synthèse</Link>
            <Link href="/controles/nouveau" className={buttonVariants()}>Nouvelle évaluation</Link>
          </>
        }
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
              <Button type="submit">Afficher les évaluations</Button>
            </form>
          )}
        </CardContent>
      </Card>

      {course && (
        <Card className="mb-4">
          <CardContent>
            <h2 className="mb-3 text-[15px] font-semibold">Évaluations — {course.label}</h2>
            {evaluations.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Aucune évaluation pour cette classe.{" "}
                <Link href="/controles/nouveau" className="font-medium text-primary hover:underline">Créer une évaluation</Link>
              </p>
            ) : (
              <ul className="grid gap-2 sm:grid-cols-2">
                {evaluations.map((e) => {
                  const active = evaluation?.id === e.id;
                  return (
                    <li key={e.id}>
                      <Link
                        href={`/notes?cours=${course.key}&eval=${e.id}`}
                        aria-current={active ? "true" : undefined}
                        className={`block rounded-xl border p-3 transition-colors hover:bg-muted ${active ? "border-primary bg-primary/5" : ""}`}
                      >
                        <span className="flex items-center justify-between gap-2">
                          <span className="font-medium">{e.title}</span>
                          <EvalTypeBadge type={e.type} />
                        </span>
                        <span className="mt-1 block text-xs text-muted-foreground">
                          {formatDate(e.date)} · coef. {String(e.coefficient).replace(".", ",")} · {e._count.grades}/{classSize} notes
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </CardContent>
        </Card>
      )}

      {course && evaluation && (
        <Card>
          <CardContent>
            <h2 className="mb-1 text-[15px] font-semibold">{evaluation.title}</h2>
            <p className="mb-4 text-sm text-muted-foreground">
              {course.label} · {formatDate(evaluation.date)} · coefficient {String(evaluation.coefficient).replace(".", ",")}
            </p>
            {evaluation.date > new Date() ? (
              <p className="rounded-xl bg-warning/15 px-3 py-2.5 text-sm text-warning-foreground">
                Cette évaluation a lieu le {formatDate(evaluation.date)} : vous pourrez saisir les notes à partir de cette date.
              </p>
            ) : rows.length === 0 ? (
              <p className="text-sm text-muted-foreground">Aucun élève actif dans cette classe.</p>
            ) : (
              <GradesForm key={evaluation.id} controlId={evaluation.id} rows={rows} />
            )}
          </CardContent>
        </Card>
      )}
    </>
  );
}
