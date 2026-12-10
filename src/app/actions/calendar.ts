"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdminAction } from "@/lib/guards";
import { logAudit } from "@/lib/audit";
import { fail, formToObject, zodErrors, type FormState } from "@/lib/form-state";
import { eventSchema } from "@/lib/validations/calendar";

/** Vacances, jours fériés, examens, événements : gérés par l'Admin de l'école. */
export async function saveEvent(_prev: FormState, formData: FormData): Promise<FormState> {
  const { user, schoolId, db } = await requireAdminAction();
  const raw = formToObject(formData);
  const parsed = eventSchema.safeParse(raw);
  if (!parsed.success) return zodErrors(parsed.error, raw);
  const d = parsed.data;

  if (d.classId && !(await db.schoolClass.findFirst({ where: { id: d.classId } }))) {
    return fail("Classe introuvable.", { classId: ["Classe introuvable."] }, raw);
  }

  const data = {
    title: d.title, type: d.type, start: d.start, end: d.end, classId: d.classId ?? null, description: d.description ?? null,
  };

  if (d.id) {
    const existing = await db.calendarEvent.findFirst({ where: { id: d.id } });
    if (!existing) return fail("Événement introuvable.", undefined, raw);
    await db.calendarEvent.update({ where: { id: existing.id }, data });
    await logAudit({ db, schoolId, userId: user.id, action: "EVENEMENT_MODIFIE", entity: "CalendarEvent", entityId: existing.id });
  } else {
    const created = await db.calendarEvent.create({ data: { schoolId, ...data } });
    await logAudit({ db, schoolId, userId: user.id, action: "EVENEMENT_CREE", entity: "CalendarEvent", entityId: created.id });
  }

  revalidatePath("/calendrier");
  redirect(`/calendrier?mois=${d.start.toISOString().slice(0, 7)}`);
}

export async function deleteEvent(formData: FormData): Promise<void> {
  const { user, schoolId, db } = await requireAdminAction();
  const id = Number(formData.get("id"));
  if (!Number.isInteger(id)) return;

  const existing = await db.calendarEvent.findFirst({ where: { id } });
  if (!existing) return;
  await db.calendarEvent.delete({ where: { id } });

  await logAudit({ db, schoolId, userId: user.id, action: "EVENEMENT_SUPPRIME", entity: "CalendarEvent", entityId: id });
  revalidatePath("/calendrier");
  redirect("/calendrier");
}
