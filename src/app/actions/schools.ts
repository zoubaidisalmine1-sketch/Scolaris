"use server";

import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/session";
import { generatePassword } from "@/lib/password";
import { fail, formToObject, zodErrors, type FormState } from "@/lib/form-state";
import { schoolSchema } from "@/lib/validations/school";
import { schoolUpdateSchema } from "@/lib/validations/school-update";

export async function createSchool(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireSession();
  if (user.role !== "SUPER_ADMIN") notFound();

  const raw = formToObject(formData);
  const parsed = schoolSchema.safeParse(raw);
  if (!parsed.success) return zodErrors(parsed.error, raw);
  const data = parsed.data;

  if (await prisma.user.findUnique({ where: { email: data.adminEmail } })) {
    return fail("Cette adresse e-mail est déjà utilisée.", { adminEmail: ["Cette adresse e-mail est déjà utilisée."] }, raw);
  }

  const password = generatePassword();
  const passwordHash = await bcrypt.hash(password, 10);
  try {
    await prisma.$transaction(async (tx) => {
      const school = await tx.school.create({
        data: {
          name: data.name,
          status: data.status,
          plan: data.plan,
          subscriptionEnd: data.subscriptionEnd ?? null,
        },
      });
      await tx.user.create({
        data: {
          schoolId: school.id,
          email: data.adminEmail,
          password: passwordHash,
          name: data.adminName,
          role: "ADMIN",
        },
      });
    });
  } catch (error) {
    if ((error as { code?: string }).code === "P2002") {
      return fail("Cette adresse e-mail est déjà utilisée.", { adminEmail: ["Cette adresse e-mail est déjà utilisée."] }, raw);
    }
    throw error;
  }

  revalidatePath("/ecoles");
  revalidatePath("/dashboard");
  return {
    ok: true,
    message: `L’école ${data.name} et son compte administrateur ont été créés.`,
    credentials: { email: data.adminEmail, password },
    link: { href: "/ecoles", label: "Voir les écoles" },
  };
}

export async function updateSchool(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireSession();
  if (user.role !== "SUPER_ADMIN") notFound();

  const raw = formToObject(formData);
  const parsed = schoolUpdateSchema.safeParse(raw);
  if (!parsed.success) return zodErrors(parsed.error, raw);
  const data = parsed.data;

  const school = await prisma.school.findUnique({ where: { id: data.id }, select: { id: true } });
  if (!school) return fail("École introuvable.", undefined, raw);

  await prisma.school.update({
    where: { id: school.id },
    data: {
      name: data.name,
      status: data.status,
      plan: data.plan,
      subscriptionEnd: data.subscriptionEnd ?? null,
    },
  });
  await prisma.auditLog.create({
    data: {
      userId: Number(user.id),
      action: "ECOLE_MODIFIEE",
      entity: "School",
      entityId: school.id,
    },
  });

  revalidatePath("/ecoles");
  revalidatePath(`/ecoles/${school.id}/modifier`);
  revalidatePath("/dashboard");
  return { ok: true, message: "Les informations de l’école ont été modifiées." };
}

export async function archiveSchool(formData: FormData): Promise<void> {
  const user = await requireSession();
  if (user.role !== "SUPER_ADMIN") notFound();

  const id = Number(formData.get("id"));
  if (!Number.isInteger(id) || id <= 0) return;

  const school = await prisma.school.findUnique({ where: { id }, select: { id: true, name: true, status: true } });
  if (!school || school.status === "archived") return;

  await prisma.school.update({ where: { id: school.id }, data: { status: "archived" } });
  await prisma.auditLog.create({
    data: {
      userId: Number(user.id),
      action: "ECOLE_ARCHIVEE",
      entity: "School",
      entityId: school.id,
      meta: JSON.stringify({ name: school.name }),
    },
  });

  revalidatePath("/ecoles");
  revalidatePath("/dashboard");
}
