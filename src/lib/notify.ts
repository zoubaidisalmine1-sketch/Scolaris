import type { ScopedDb } from "./scoped-db";

export type NotificationInput = { userId: number; type: string; title: string; message: string; link?: string };

export async function notify(db: Pick<ScopedDb, "notification">, schoolId: number, items: NotificationInput[]) {
  if (!items.length) return;
  await db.notification.createMany({
    data: items.map((i) => ({
      schoolId, userId: i.userId, type: i.type, title: i.title, message: i.message, link: i.link ?? null,
    })),
  });
}
