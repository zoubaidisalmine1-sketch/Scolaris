import { requireSession } from "@/lib/session";
import { scopedDb } from "@/lib/scoped-db";
import { AppShell } from "@/components/layout/app-shell";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireSession();
  const unread =
    user.schoolId != null
      ? await scopedDb(user.schoolId).notification.count({ where: { userId: Number(user.id), readAt: null } })
      : 0;

  return (
    <AppShell user={{ name: user.name ?? "Utilisateur", role: user.role, schoolName: user.schoolName }} unread={unread}>
      {children}
    </AppShell>
  );
}
