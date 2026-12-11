import Link from "next/link";
import { notFound } from "next/navigation";
import { requireSession } from "@/lib/session";
import { scopedDb } from "@/lib/scoped-db";
import { messagingContacts } from "@/lib/messaging-access";
import { ROLE_LABELS } from "@/lib/utils";
import { formatDateTime } from "@/lib/format";
import { PageHeading } from "@/components/common/page-heading";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { MessageForm } from "@/components/messaging/message-form";
import { MarkConversationRead } from "@/components/messaging/mark-read";

export const dynamic = "force-dynamic";
const ROLES = ["ADMIN", "TEACHER", "STUDENT"];

export default async function ConversationPage({ params }: { params: { id: string } }) {
  const user = await requireSession();
  if (user.schoolId == null || !ROLES.includes(user.role)) notFound();
  const id = Number(params.id);
  if (!Number.isInteger(id) || id <= 0) notFound();

  const db = scopedDb(user.schoolId);
  const userId = Number(user.id);
  const conversation = await db.directConversation.findFirst({
    where: { id, OR: [{ userAId: userId }, { userBId: userId }] },
    include: {
      userA: { select: { id: true, name: true, role: true } },
      userB: { select: { id: true, name: true, role: true } },
    },
  });
  if (!conversation) notFound();

  const other = conversation.userAId === userId ? conversation.userB : conversation.userA;
  const contacts = await messagingContacts(db, user);
  if (!contacts.some((contact) => contact.id === other.id)) notFound();

  const descendingMessages = await db.directMessage.findMany({
    where: { conversationId: id },
    orderBy: { createdAt: "desc" },
    take: 100,
    include: { sender: { select: { name: true } } },
  });
  const messages = descendingMessages.reverse();

  return (
    <>
      <PageHeading
        title={other.name}
        subtitle={ROLE_LABELS[other.role] ?? other.role}
        actions={<Link href="/messagerie" className={buttonVariants({ variant: "outline" })}>Retour à la messagerie</Link>}
      />
      <MarkConversationRead conversationId={id} />
      <Card>
        <CardContent>
          <ol className="mb-6 space-y-3" aria-label="Messages de la conversation">
            {messages.map((message) => {
              const own = message.senderId === userId;
              return (
                <li key={message.id} className={`flex ${own ? "justify-end" : "justify-start"}`}>
                  <div className={`max-w-[85%] rounded-2xl px-4 py-3 sm:max-w-[70%] ${own ? "bg-primary text-primary-foreground" : "bg-muted"}`}>
                    <p className="mb-1 text-xs font-medium opacity-80">{own ? "Vous" : message.sender.name}</p>
                    <p className="whitespace-pre-wrap break-words text-sm">{message.body}</p>
                    <time className="mt-2 block text-right text-[11px] opacity-70">{formatDateTime(message.createdAt)}</time>
                  </div>
                </li>
              );
            })}
          </ol>
          <div className="border-t pt-4">
            <MessageForm conversationId={id} />
          </div>
        </CardContent>
      </Card>
    </>
  );
}
