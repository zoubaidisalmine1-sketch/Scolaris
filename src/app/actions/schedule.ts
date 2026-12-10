"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdminAction } from "@/lib/guards";
import { logAudit } from "@/lib/audit";
import { DAYS } from "@/lib/teacher-access";
import { fail, formToObject, zodErrors, type FormState } from "@/lib/form-state";
import { slotSchema } from "@/lib/validations/schedule";

const overlaps = (aStart: string, aEnd: string, bStart: string, bEnd: string) => aStart < bEnd && bStart < aEnd;

/** Création / modification d'un créneau de l'emploi du temps (Admin d'école). */
export async function saveSlot(_prev: FormState, formData: FormData): Promise<FormState> {
  const { user, schoolId, db } = await requireAdminAction();
  const raw = formToObject(formData);
  const parsed = slotSchema.safeParse(raw);
  if (!parsed.success) return zodErrors(parsed.error, raw);
  const d = parsed.data;
  const [subjectId, teacherId] = d.cours.split("-").map(Number);

  const klass = await db.schoolClass.findFirst({ where: { id: d.classId } });
  if (!klass) return fail("Classe introuvable.", undefined, raw);

  // Le couple matière / enseignant doit exister dans les affectations de cette classe.
  const assignment = await db.teacherAssignment.findFirst({ where: { classId: d.classId, subjectId, teacherId } });
  if (!assignment) {
    return fail("Cet enseignant n’est pas affecté à cette matière dans cette classe.", { cours: ["Choix non autorisé."] }, raw);
  }

  // Détection des conflits d'horaires : classe, enseignant, salle.
  const room = d.room ?? null;
  const sameDay = await db.schedule.findMany({
    where: {
      dayOfWeek: d.dayOfWeek,
      ...(d.id ? { id: { not: d.id } } : {}),
      OR: [{ classId: d.classId }, { teacherId }, ...(room ? [{ room }] : [])],
    },
    include: { subject: true, schoolClass: true, teacher: { include: { user: true } } },
  });
  const day = DAYS.find((x) => x.value === d.dayOfWeek)?.label ?? "";
  for (const s of sameDay) {
    if (!overlaps(d.startTime, d.endTime, s.startTime, s.endTime)) continue;
    const when = `${day} de ${s.startTime} à ${s.endTime}`;
    const msg =
      s.classId === d.classId ? `Conflit : la classe ${klass.name} a déjà ${s.subject.name} ${when}.`
      : s.teacherId === teacherId ? `Conflit : ${s.teacher.user.name} enseigne déjà à la classe ${s.schoolClass.name} ${when}.`
      : `Conflit : la salle ${s.room} est déjà occupée par la classe ${s.schoolClass.name} ${when}.`;
    return fail(msg, undefined, raw);
  }

  const data = { classId: d.classId, teacherId, subjectId, dayOfWeek: d.dayOfWeek, startTime: d.startTime, endTime: d.endTime, room };
  if (d.id) {
    const existing = await db.schedule.findFirst({ where: { id: d.id } });
    if (!existing) return fail("Créneau introuvable.", undefined, raw);
    await db.schedule.update({ where: { id: existing.id }, data });
    await logAudit({ db, schoolId, userId: user.id, action: "CRENEAU_MODIFIE", entity: "Schedule", entityId: existing.id });
  } else {
    const created = await db.schedule.create({ data: { schoolId, ...data } });
    await logAudit({ db, schoolId, userId: user.id, action: "CRENEAU_CREE", entity: "Schedule", entityId: created.id });
  }

  revalidatePath("/emploi-du-temps");
  redirect(`/emploi-du-temps?classe=${d.classId}`);
}

export async function deleteSlot(formData: FormData): Promise<void> {
  const { user, schoolId, db } = await requireAdminAction();
  const id = Number(formData.get("id"));
  if (!Number.isInteger(id)) return;

  const existing = await db.schedule.findFirst({ where: { id } });
  if (!existing) return;
  await db.schedule.delete({ where: { id } });

  await logAudit({ db, schoolId, userId: user.id, action: "CRENEAU_SUPPRIME", entity: "Schedule", entityId: id });
  revalidatePath("/emploi-du-temps");
  redirect(`/emploi-du-temps?classe=${existing.classId}`);
}
