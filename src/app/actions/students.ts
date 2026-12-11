"use server";

import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireAdminAction } from "@/lib/guards";
import { logAudit } from "@/lib/audit";
import { generatePassword } from "@/lib/password";
import { currentSchoolYear } from "@/lib/school-year";
import { checkClassRoom, hasPaidTuitionInstallment, nextMatricule, syncCurrentEnrollment } from "@/lib/school-rules";
import { fail, formToObject, zodErrors, type FormState } from "@/lib/form-state";
import { studentSchema } from "@/lib/validations/student";

/** Création ou modification d'un élève (modification si le champ caché « id » est présent). */
export async function saveStudent(_prev: FormState, formData: FormData): Promise<FormState> {
  const { user, schoolId, db } = await requireAdminAction(); // schoolId : session uniquement
  const raw = formToObject(formData);
  const parsed = studentSchema.safeParse(raw);
  if (!parsed.success) return zodErrors(parsed.error, raw);
  const d = parsed.data;
  const year = currentSchoolYear();

  // Toute référence reçue du formulaire doit appartenir à l'école de la session.
  if (d.classId && !(await db.schoolClass.findFirst({ where: { id: d.classId } }))) {
    return fail("Classe introuvable.", { classId: ["Classe introuvable."] }, raw);
  }
  if (d.parentId && !(await db.parent.findFirst({ where: { id: d.parentId } }))) {
    return fail("Parent introuvable.", { parentId: ["Parent introuvable."] }, raw);
  }
  if (d.parentPhone && !d.parentId) {
    return fail("Veuillez corriger les champs signalés.", { parentPhone: ["Choisissez d’abord un parent pour enregistrer son téléphone."] }, raw);
  }

  /* ------------------------------ Modification ------------------------------ */
  if (d.id) {
    const existing = await db.student.findFirst({ where: { id: d.id } });
    if (!existing) return fail("Élève introuvable.", undefined, raw);

    const classChanged = (existing.classId ?? null) !== (d.classId ?? null);
    if (d.classId && classChanged) {
      if (d.status !== "ACTIF") {
        const msg = "Réactivez l’élève avant de l’affecter à une classe.";
        return fail(msg, { status: [msg] }, raw);
      }
      if (!(await hasPaidTuitionInstallment(db, existing.id, year))) {
        const msg = "Une échéance de scolarité correspondant à un semestre doit être entièrement réglée avant d’affecter l’élève à une classe.";
        return fail(msg, { classId: [msg] }, raw);
      }
      const msg = await checkClassRoom(db, d.classId, existing.id, year);
      if (msg) return fail(msg, { classId: [msg] }, raw);
    }

    await db.$transaction(async (tx) => {
      await tx.student.update({
        where: { id: existing.id },
        data: {
          firstName: d.firstName,
          lastName: d.lastName,
          birthDate: d.birthDate ?? null,
          gender: d.gender,
          classId: d.classId ?? null,
          parentId: d.parentId ?? null,
          status: d.status,
        },
      });
      await tx.user.update({
        where: { id: existing.userId },
        data: { name: `${d.firstName} ${d.lastName}`, active: d.status === "ACTIF" },
      });
      if (classChanged) await syncCurrentEnrollment(tx, schoolId, existing.id, d.classId ?? null, year);
      if (d.parentId && d.parentPhone) await tx.parent.update({ where: { id: d.parentId }, data: { phone: d.parentPhone } });
    });

    await logAudit({ db, schoolId, userId: user.id, action: "ELEVE_MODIFIE", entity: "Student", entityId: existing.id });
    revalidatePath("/eleves");
    revalidatePath("/inscriptions");
    redirect(`/eleves/${existing.id}`);
  }

  /* -------------------------------- Création -------------------------------- */
  if (d.classId && d.status !== "ACTIF") {
    const msg = "Un élève inactif ne peut pas être inscrit en attente.";
    return fail(msg, { status: [msg] }, raw);
  }
  if (d.classId) {
    const msg = await checkClassRoom(db, d.classId, undefined, year);
    if (msg) return fail(msg, { classId: [msg] }, raw);
  }

  const matricule = d.matricule ?? (await nextMatricule(db));
  if (await db.student.findFirst({ where: { matricule } })) {
    return fail("Ce matricule existe déjà dans votre école.", { matricule: ["Ce matricule existe déjà."] }, raw);
  }

  const loginEmail = d.email ?? `eleve.${schoolId}.${matricule.toLowerCase().replace(/[^a-z0-9]/g, "")}@scolaris.local`;
  // L'e-mail est unique dans toute la base : vérification hors filtre d'école.
  if (await prisma.user.findUnique({ where: { email: loginEmail } })) {
    return fail("Cette adresse e-mail est déjà utilisée.", { email: ["Cette adresse e-mail est déjà utilisée."] }, raw);
  }

  const password = generatePassword();
  const hash = await bcrypt.hash(password, 10);

  const student = await db.$transaction(async (tx) => {
    const u = await tx.user.create({
      data: { schoolId, email: loginEmail, password: hash, name: `${d.firstName} ${d.lastName}`, role: "STUDENT", active: d.status === "ACTIF" },
    });
    const s = await tx.student.create({
      data: {
        schoolId, userId: u.id, matricule,
        firstName: d.firstName, lastName: d.lastName,
        birthDate: d.birthDate ?? null, gender: d.gender,
        classId: null, parentId: d.parentId ?? null,
        status: d.status, schoolYear: year,
      },
    });
    if (d.classId) {
      await tx.enrollment.create({
        data: { schoolId, studentId: s.id, classId: d.classId, schoolYear: year, enrolledAt: new Date(), status: "EN_ATTENTE" },
      });
    }
    if (d.parentId && d.parentPhone) await tx.parent.update({ where: { id: d.parentId }, data: { phone: d.parentPhone } });
    return s;
  });

  await logAudit({ db, schoolId, userId: user.id, action: "ELEVE_CREE", entity: "Student", entityId: student.id });
  revalidatePath("/eleves");
  revalidatePath("/inscriptions");
  revalidatePath("/classes");

  return {
    ok: true,
    message: `L’élève ${d.firstName} ${d.lastName} a été créé (matricule ${matricule}).${d.classId ? " Son inscription reste en attente jusqu’au paiement complet d’une échéance de scolarité." : ""}`,
    credentials: { email: loginEmail, password },
    link: { href: `/eleves/${student.id}`, label: "Voir la fiche de l’élève" },
  };
}

/** Désactive ou réactive un élève (son compte de connexion suit son statut). */
export async function toggleStudentActive(formData: FormData): Promise<void> {
  const { user, schoolId, db } = await requireAdminAction();
  const id = Number(formData.get("id"));
  if (!Number.isInteger(id)) return;

  const student = await db.student.findFirst({ where: { id } });
  if (!student) return;

  const nextStatus = student.status === "ACTIF" ? "INACTIF" : "ACTIF";
  await db.$transaction(async (tx) => {
    await tx.student.update({ where: { id }, data: { status: nextStatus } });
    await tx.user.update({ where: { id: student.userId }, data: { active: nextStatus === "ACTIF" } });
  });

  await logAudit({ db, schoolId, userId: user.id, action: nextStatus === "ACTIF" ? "ELEVE_REACTIVE" : "ELEVE_DESACTIVE", entity: "Student", entityId: id });
  revalidatePath("/eleves");
  revalidatePath(`/eleves/${id}`);
}
