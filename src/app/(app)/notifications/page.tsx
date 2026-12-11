import Link from "next/link";
import { notFound } from "next/navigation";
import { AlertCircle, Bell, CalendarCheck, Megaphone, NotebookPen, Wallet } from "lucide-react";
import { requireSession } from "@/lib/session";
import { scopedDb } from "@/lib/scoped-db";
import { markAllNotificationsRead, markNotificationRead } from "@/app/actions/notifications";
import { formatDateTime } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { PageHeading } from "@/components/common/page-heading";

export const dynamic = "force-dynamic";

const NOTIFICATION_STYLE: Record<string, { icon: typeof Bell; tone: string }> = {
  ABSENCE: { icon: CalendarCheck, tone: "bg-red-50 text-red-600" },
  RETARD: { icon: CalendarCheck, tone: "bg-orange-50 text-orange-600" },
  PAIEMENT: { icon: Wallet, tone: "bg-emerald-50 text-emerald-600" },
  RAPPEL: { icon: Wallet, tone: "bg-amber-50 text-amber-600" },
  DEVOIR: { icon: NotebookPen, tone: "bg-primary/10 text-primary" },
  REMISE: { icon: NotebookPen, tone: "bg-primary/10 text-primary" },
  ANNONCE: { icon: Megaphone, tone: "bg-accent/10 text-accent-foreground" },
  NOTE: { icon: Bell, tone: "bg-primary/10 text-primary" },
};

export default async function NotificationsPage() {
  const user = await requireSession();
  if (user.schoolId == null) notFound();
  const db = scopedDb(user.schoolId);

  // Chacun ne voit que SES notifications.
  const notifications = await db.notification.findMany({
    where: { userId: Number(user.id) },
    orderBy: { createdAt: "desc" },
    take: 50,
  });
  const unread = notifications.filter((n) => !n.readAt).length;

  return (
    <>
      <PageHeading
        title="Notifications"
        subtitle={unread > 0 ? `${unread} non lue${unread > 1 ? "s" : ""}` : "Tout est à jour."}
        actions={
          unread > 0 && (
            <form action={markAllNotificationsRead}>
              <Button type="submit" variant="outline">Tout marquer comme lu</Button>
            </form>
          )
        }
      />

      <Card>
        <CardContent className="p-0">
          {notifications.length === 0 ? (
            <p className="py-12 text-center text-sm text-muted-foreground">Aucune notification pour le moment.</p>
          ) : (
            <ul className="divide-y">
              {notifications.map((n) => {
                const style = NOTIFICATION_STYLE[n.type];
                const Icon = style?.icon ?? AlertCircle;
                return (
                  <li key={n.id} className={`flex flex-wrap items-start justify-between gap-4 p-5 transition-colors ${n.readAt ? "bg-card" : "bg-primary/[0.04]"}`}>
                  <div className="flex min-w-0 flex-1 items-start gap-3">
                    <span className={`relative mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-xl ${style?.tone ?? "bg-muted text-muted-foreground"}`}>
                      <Icon className="size-[18px]" aria-hidden />
                      {!n.readAt && <span className="absolute -right-1 -top-1 size-2.5 rounded-full bg-primary ring-2 ring-card" aria-label="Non lu" />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="flex items-center gap-2 text-sm">
                        <span className={n.readAt ? "font-medium" : "font-semibold"}>{n.title}</span>
                        {!n.readAt && <Badge variant="primary">Nouveau</Badge>}
                      </p>
                      <p className="mt-1 text-sm text-muted-foreground">{n.message}</p>
                      <p className="mt-1 text-xs text-muted-foreground">{formatDateTime(n.createdAt)}</p>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    {n.link && <Link href={n.link} className={buttonVariants({ variant: "outline", size: "sm" })}>Voir</Link>}
                    {!n.readAt && (
                      <form action={markNotificationRead}>
                        <input type="hidden" name="id" value={n.id} />
                        <Button type="submit" variant="ghost" size="sm">Marquer comme lu</Button>
                      </form>
                    )}
                  </div>
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>
    </>
  );
}
