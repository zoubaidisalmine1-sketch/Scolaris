"use server";

import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireAdminAction } from "@/lib/guards";
import { logAudit } from "@/lib/audit";
import { fail, formToObject, zodErrors, type FormState } from "@/lib/form-state";
import { settingsSchema } from "@/lib/validations/settings";

export async function saveSchoolSettings(_prev: FormState, formData: FormData): Promise<FormState> {
  const { user, schoolId, db } = await requireAdminAction();
  const submitted = formToObject(formData);
  const raw = { ...submitted, currentPassword: "", newPassword: "", confirmPassword: "" };
  const parsed = settingsSchema.safeParse(submitted);
  if (!parsed.success) return zodErrors(parsed.error, raw);
  const data = parsed.data;

  const account = await db.user.findFirst({ where: { id: Number(user.id) } });
  if (!account || !(await bcrypt.compare(data.currentPassword, account.password))) {
    return fail("Le mot de passe actuel est incorrect.", undefined, raw);
  }

  const existingEmail = await prisma.user.findUnique({ where: { email: data.adminEmail } });
  if (existingEmail && existingEmail.id !== account.id) {
    return fail("Cette adresse e-mail est déjà utilisée.", { adminEmail: ["Cette adresse e-mail est déjà utilisée."] }, raw);
  }

  const password = data.newPassword ? await bcrypt.hash(data.newPassword, 10) : undefined;
  try {
    await prisma.$transaction([
      prisma.school.update({ where: { id: schoolId }, data: { name: data.schoolName } }),
      prisma.user.update({
        where: { id: account.id },
        data: { name: data.adminName, email: data.adminEmail, ...(password ? { password } : {}) },
      }),
    ]);
  } catch (error) {
    if ((error as { code?: string }).code === "P2002") {
      return fail("Cette adresse e-mail est déjà utilisée.", { adminEmail: ["Cette adresse e-mail est déjà utilisée."] }, raw);
    }
    throw error;
  }

  await logAudit({ db, schoolId, userId: user.id, action: "PARAMETRES_MODIFIES", entity: "School", entityId: schoolId });
  revalidatePath("/parametres");
  revalidatePath("/dashboard");
  revalidatePath("/", "layout");
  return { ok: true, message: "Les paramètres ont été enregistrés." };
}
