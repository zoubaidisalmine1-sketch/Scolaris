"use server";

import { revalidatePath } from "next/cache";
import { notFound, redirect } from "next/navigation";
import { requireSession } from "@/lib/session";
import { scopedDb } from "@/lib/scoped-db";
import { messagingContacts } from "@/lib/messaging-access";
import { fail, formToObject, zodErrors, type FormState } from "@/lib/form-state";
import { directMessageSchema } from "@/lib/validations/direct-message";

const MESSAGING_ROLES = ["ADMIN", "TEACHER", "STUDENT"];

export async function sendDirectMessage(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireSession();
  if (user.schoolId == null || !MESSAGING_ROLES.includes(user.role)) notFound();

  const raw = formToObject(formData);
  const parsed = directMessageSchema.safeParse(raw);
  if (!parsed.success) return zodErrors(parsed.error, raw);

  const db = scopedDb(user.schoolId);
  const userId = Number(user.id);
  const contacts = await messagingContacts(db, user);
  let conversation;

  if (parsed.data.conversationId) {
    conversation = await db.directConversation.findFirst({
      where: {
        id: parsed.data.conversationId,
        OR: [{ userAId: userId }, { userBId: userId }],
      },
    });
    const otherUserId = conversation
      ? conversation.userAId === userId ? conversation.userBId : conversation.userAId
      : -1;
    if (!conversation || !contacts.some((contact) => contact.id === otherUserId)) {
      return fail("Cette conversation n’est pas accessible.", undefined, raw);
    }
  } else {
    const recipientId = parsed.data.recipientId!;
    if (!contacts.some((contact) => contact.id === recipientId)) {
      return fail("Ce destinataire n’est pas autorisé.", { recipientId: ["Choisissez un destinataire autorisé."] }, raw);
    }

    const userAId = Math.min(userId, recipientId);
    const userBId = Math.max(userId, recipientId);
    conversation = await db.directConversation.findFirst({ where: { userAId, userBId } });
    if (!conversation) {
      try {
        conversation = await db.directConversation.create({
          data: { schoolId: user.schoolId, userAId, userBId },
        });
      } catch (error) {
        if ((error as { code?: string }).code !== "P2002") throw error;
        conversation = await db.directConversation.findFirst({ where: { userAId, userBId } });
        if (!conversation) throw error;
      }
    }
  }

  const now = new Date();
  await db.$transaction(async (tx) => {
    await tx.directMessage.create({
      data: {
        schoolId: user.schoolId!,
        conversationId: conversation.id,
        senderId: userId,
        body: parsed.data.body,
      },
    });
    await tx.directConversation.update({
      where: { id: conversation.id },
      data: { updatedAt: now },
    });
  });

  revalidatePath("/messagerie");
  revalidatePath(`/messagerie/${conversation.id}`);
  revalidatePath("/", "layout");
  redirect(`/messagerie/${conversation.id}`);
}

export async function markConversationRead(conversationId: number): Promise<void> {
  const user = await requireSession();
  if (user.schoolId == null || !MESSAGING_ROLES.includes(user.role) || !Number.isInteger(conversationId)) return;

  const db = scopedDb(user.schoolId);
  const userId = Number(user.id);
  const conversation = await db.directConversation.findFirst({
    where: { id: conversationId, OR: [{ userAId: userId }, { userBId: userId }] },
  });
  if (!conversation) return;

  const otherUserId = conversation.userAId === userId ? conversation.userBId : conversation.userAId;
  const contacts = await messagingContacts(db, user);
  if (!contacts.some((contact) => contact.id === otherUserId)) return;

  await db.directMessage.updateMany({
    where: { conversationId, senderId: { not: userId }, readAt: null },
    data: { readAt: new Date() },
  });
  revalidatePath("/messagerie");
  revalidatePath("/", "layout");
}
