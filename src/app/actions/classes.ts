"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdminAction } from "@/lib/guards";
import { logAudit } from "@/lib/audit";
import { fail, formToObject, zodErrors, type FormState } from "@/lib/form-state";
import { classSchema } from "@/lib/validations/class";

export async function saveClass(_prev: FormState, formData: FormData): Promise<FormState> {
  const { user, schoolId, db } = await requireAdminAction();
  const raw = formToObject(formData);
  const parsed = classSchema.safeParse(raw);
  if (!parsed.success) return zodErrors(parsed.error, raw);
  const d = parsed.data;

  const duplicate = await db.schoolClass.findFirst({
    where: { name: d.name, ...(d.id ? { id: { not: d.id } } : {}) },
  });
  if (duplicate) return fail("Une classe porte déjà ce nom.", { name: ["Une classe porte déjà ce nom."] }, raw);

  if (d.mainTeacherId && !(await db.teacher.findFirst({ where: { id: d.mainTeacherId } }))) {
    return fail("Enseignant introuvable.", { mainTeacherId: ["Enseignant introuvable."] }, raw);
  }

  if (d.id) {
    const existing = await db.schoolClass.findFirst({ where: { id: d.id } });
    if (!existing) return fail("Classe introuvable.", undefined, raw);

    const enrolled = await db.student.count({ where: { classId: existing.id } });
    if (d.capacity < enrolled) {
      const msg = `La capacité ne peut pas être inférieure à l’effectif actuel (${enrolled} élèves).`;
      return fail(msg, { capacity: [msg] }, raw);
    }

    await db.schoolClass.update({
      where: { id: existing.id },
      data: { name: d.name, level: d.level, capacity: d.capacity, mainTeacherId: d.mainTeacherId ?? null, room: d.room ?? null },
    });
    await logAudit({ db, schoolId, userId: user.id, action: "CLASSE_MODIFIEE", entity: "SchoolClass", entityId: existing.id });
  } else {
    const created = await db.schoolClass.create({
      data: { schoolId, name: d.name, level: d.level, capacity: d.capacity, mainTeacherId: d.mainTeacherId ?? null, room: d.room ?? null },
    });
    await logAudit({ db, schoolId, userId: user.id, action: "CLASSE_CREEE", entity: "SchoolClass", entityId: created.id });
  }

  revalidatePath("/classes");
  revalidatePath("/dashboard");
  redirect("/classes");
}
