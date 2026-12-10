"use server";

import { revalidatePath } from "next/cache";
import { requireSession } from "@/lib/session";
import { scopedDb } from "@/lib/scoped-db";

/** Chaque utilisateur ne peut marquer que SES notifications. */
export async function markNotificationRead(formData: FormData): Promise<void> {
  const user = await requireSession();
  if (user.schoolId == null) return;
  const id = Number(formData.get("id"));
  if (!Number.isInteger(id)) return;

  await scopedDb(user.schoolId).notification.updateMany({
    where: { id, userId: Number(user.id), readAt: null },
    data: { readAt: new Date() },
  });
  revalidatePath("/notifications");
  revalidatePath("/", "layout");
}

export async function markAllNotificationsRead(): Promise<void> {
  const user = await requireSession();
  if (user.schoolId == null) return;

  await scopedDb(user.schoolId).notification.updateMany({
    where: { userId: Number(user.id), readAt: null },
    data: { readAt: new Date() },
  });
  revalidatePath("/notifications");
  revalidatePath("/", "layout");
}
