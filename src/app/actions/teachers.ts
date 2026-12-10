"use server";

import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireAdminAction } from "@/lib/guards";
import { logAudit } from "@/lib/audit";
import { generatePassword } from "@/lib/password";
import { fail, formToObject, zodErrors, type FormState } from "@/lib/form-state";
import { teacherSchema } from "@/lib/validations/teacher";

export async function saveTeacher(_prev: FormState, formData: FormData): Promise<FormState> {
  const { user, schoolId, db } = await requireAdminAction();
  const raw = formToObject(formData, ["subjectIds", "classIds"]);
  const parsed = teacherSchema.safeParse(raw);
  if (!parsed.success) return zodErrors(parsed.error, raw);
  const d = parsed.data;

  const subjectIds = Array.from(new Set(d.subjectIds));
  const classIds = Array.from(new Set(d.classIds));

  // Matières et classes doivent toutes appartenir à l'école de la session.
  if ((await db.subject.count({ where: { id: { in: subjectIds } } })) !== subjectIds.length) {
    return fail("Une matière sélectionnée est introuvable.", { subjectIds: ["Une matière sélectionnée est introuvable."] }, raw);
  }
  if (classIds.length && (await db.schoolClass.count({ where: { id: { in: classIds } } })) !== classIds.length) {
    return fail("Une classe sélectionnée est introuvable.", { classIds: ["Une classe sélectionnée est introuvable."] }, raw);
  }

  const fullName = `${d.firstName} ${d.lastName}`;
  const assignments = (teacherId: number) =>
    classIds.flatMap((classId) => subjectIds.map((subjectId) => ({ schoolId, teacherId, classId, subjectId })));
  const links = (teacherId: number) => subjectIds.map((subjectId) => ({ schoolId, teacherId, subjectId }));

  /* ------------------------------ Modification ------------------------------ */
  if (d.id) {
    const teacher = await db.teacher.findFirst({ where: { id: d.id } });
    if (!teacher) return fail("Enseignant introuvable.", undefined, raw);

    const other = await prisma.user.findUnique({ where: { email: d.email } });
    if (other && other.id !== teacher.userId) {
      return fail("Cette adresse e-mail est déjà utilisée.", { email: ["Cette adresse e-mail est déjà utilisée."] }, raw);
    }

    await db.$transaction(async (tx) => {
      await tx.user.update({ where: { id: teacher.userId }, data: { name: fullName, email: d.email } });
      await tx.teacher.update({
        where: { id: teacher.id },
        data: { firstName: d.firstName, lastName: d.lastName, phone: d.phone ?? null, subjectId: subjectIds[0] },
      });
      await tx.teacherSubject.deleteMany({ where: { teacherId: teacher.id } });
      await tx.teacherAssignment.deleteMany({ where: { teacherId: teacher.id } });
      await tx.teacherSubject.createMany({ data: links(teacher.id) });
      if (classIds.length) await tx.teacherAssignment.createMany({ data: assignments(teacher.id) });
    });

    await logAudit({ db, schoolId, userId: user.id, action: "ENSEIGNANT_MODIFIE", entity: "Teacher", entityId: teacher.id });
    revalidatePath("/enseignants");
    redirect("/enseignants");
  }

  /* -------------------------------- Création -------------------------------- */
  if (await prisma.user.findUnique({ where: { email: d.email } })) {
    return fail("Cette adresse e-mail est déjà utilisée.", { email: ["Cette adresse e-mail est déjà utilisée."] }, raw);
  }

  const password = generatePassword();
  const hash = await bcrypt.hash(password, 10);

  const teacher = await db.$transaction(async (tx) => {
    const u = await tx.user.create({ data: { schoolId, email: d.email, password: hash, name: fullName, role: "TEACHER" } });
    const t = await tx.teacher.create({
      data: { schoolId, userId: u.id, firstName: d.firstName, lastName: d.lastName, phone: d.phone ?? null, subjectId: subjectIds[0] },
    });
    await tx.teacherSubject.createMany({ data: links(t.id) });
    if (classIds.length) await tx.teacherAssignment.createMany({ data: assignments(t.id) });
    return t;
  });

  await logAudit({ db, schoolId, userId: user.id, action: "ENSEIGNANT_CREE", entity: "Teacher", entityId: teacher.id });
  revalidatePath("/enseignants");

  return {
    ok: true,
    message: `L’enseignant ${fullName} a été créé.`,
    credentials: { email: d.email, password },
    link: { href: "/enseignants", label: "Retour à la liste des enseignants" },
  };
}

export async function toggleTeacherActive(formData: FormData): Promise<void> {
  const { user, schoolId, db } = await requireAdminAction();
  const id = Number(formData.get("id"));
  if (!Number.isInteger(id)) return;

  const teacher = await db.teacher.findFirst({ where: { id }, include: { user: true } });
  if (!teacher) return;

  await db.user.update({ where: { id: teacher.userId }, data: { active: !teacher.user.active } });
  await logAudit({ db, schoolId, userId: user.id, action: teacher.user.active ? "ENSEIGNANT_DESACTIVE" : "ENSEIGNANT_REACTIVE", entity: "Teacher", entityId: id });
  revalidatePath("/enseignants");
}
