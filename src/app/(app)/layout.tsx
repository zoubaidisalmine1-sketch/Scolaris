import { requireSession } from "@/lib/session";
import { scopedDb } from "@/lib/scoped-db";
import { prisma } from "@/lib/prisma";
import { AppShell } from "@/components/layout/app-shell";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireSession();
  const db = user.schoolId != null ? scopedDb(user.schoolId) : null;
  const userId = Number(user.id);
  const [unread, profile, unreadMessages] = await Promise.all([
    db
      ? db.notification.count({ where: { userId, readAt: null } })
      : Promise.resolve(0),
    prisma.user.findUnique({
      where: { id: Number(user.id) },
      select: { name: true, school: { select: { name: true } } },
    }),
    db && ["ADMIN", "TEACHER", "STUDENT"].includes(user.role)
      ? db.directMessage.count({
          where: {
            senderId: { not: userId },
            readAt: null,
            conversation: { OR: [{ userAId: userId }, { userBId: userId }] },
          },
        })
      : Promise.resolve(0),
  ]);

  return (
    <AppShell
      user={{ name: profile?.name ?? user.name ?? "Utilisateur", role: user.role, schoolName: profile?.school?.name ?? user.schoolName }}
      unread={unread}
      unreadMessages={unreadMessages}
    >
      {children}
    </AppShell>
  );
}
