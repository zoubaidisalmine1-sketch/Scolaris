import Link from "next/link";
import { notFound } from "next/navigation";
import { requireSession } from "@/lib/session";
import { scopedDb } from "@/lib/scoped-db";
import { messagingContacts } from "@/lib/messaging-access";
import { ROLE_LABELS } from "@/lib/utils";
import { PageHeading } from "@/components/common/page-heading";
import { buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { formatDateTime } from "@/lib/format";

export const dynamic = "force-dynamic";
const ROLES = ["ADMIN", "TEACHER", "STUDENT"];

export default async function MessagingInbox() {
  const user = await requireSession();
  if (user.schoolId == null || !ROLES.includes(user.role)) notFound();

  const db = scopedDb(user.schoolId);
  const userId = Number(user.id);
  const [contacts, conversations] = await Promise.all([
    messagingContacts(db, user),
    db.directConversation.findMany({
      where: { OR: [{ userAId: userId }, { userBId: userId }] },
      orderBy: { updatedAt: "desc" },
      include: {
        userA: { select: { id: true, name: true, role: true } },
        userB: { select: { id: true, name: true, role: true } },
        messages: {
          orderBy: { createdAt: "desc" },
          take: 1,
          select: { body: true, createdAt: true },
        },
      },
    }),
  ]);
  const contactIds = new Set(contacts.map((contact) => contact.id));
  const visibleConversations = conversations.filter((conversation) =>
    contactIds.has(conversation.userAId === userId ? conversation.userBId : conversation.userAId)
  );
  const ids = visibleConversations.map((conversation) => conversation.id);
  const unreadGroups = ids.length
    ? await db.directMessage.groupBy({
        by: ["conversationId"],
        where: { conversationId: { in: ids }, senderId: { not: userId }, readAt: null },
        _count: { _all: true },
      })
    : [];
  const unreadByConversation = new Map(unreadGroups.map((row) => [row.conversationId, row._count._all]));
  const unreadTotal = unreadGroups.reduce((total, row) => total + row._count._all, 0);

  return (
    <>
      <PageHeading
        title="Messagerie"
        subtitle={`${visibleConversations.length} conversation${visibleConversations.length === 1 ? "" : "s"} · ${unreadTotal} message${unreadTotal === 1 ? " non lu" : "s non lus"}`}
        actions={<Link href="/messagerie/nouveau" className={buttonVariants()}>Nouveau message</Link>}
      />
      <div className="space-y-3">
        {visibleConversations.length === 0 ? (
          <Card><CardContent><p className="py-8 text-center text-sm text-muted-foreground">Aucune conversation. Envoyez votre premier message.</p></CardContent></Card>
        ) : (
          visibleConversations.map((conversation) => {
            const other = conversation.userAId === userId ? conversation.userB : conversation.userA;
            const lastMessage = conversation.messages[0];
            const unread = unreadByConversation.get(conversation.id) ?? 0;
            return (
              <Link key={conversation.id} href={`/messagerie/${conversation.id}`} className="block rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                <Card className="transition-colors hover:bg-muted/40">
                  <CardContent className="flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <p className="flex flex-wrap items-center gap-2 font-semibold">
                        {other.name}
                        <Badge variant="neutral">{ROLE_LABELS[other.role] ?? other.role}</Badge>
                        {unread > 0 && <Badge variant="primary">{unread} non lu{unread > 1 ? "s" : ""}</Badge>}
                      </p>
                      <p className="mt-1 truncate text-sm text-muted-foreground">{lastMessage?.body ?? "Aucun message"}</p>
                    </div>
                    {lastMessage && <time className="shrink-0 text-xs text-muted-foreground">{formatDateTime(lastMessage.createdAt)}</time>}
                  </CardContent>
                </Card>
              </Link>
            );
          })
        )}
      </div>
    </>
  );
}
