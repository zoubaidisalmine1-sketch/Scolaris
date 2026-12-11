import { notFound } from "next/navigation";
import { requireSession } from "@/lib/session";
import { scopedDb } from "@/lib/scoped-db";
import { messagingContacts } from "@/lib/messaging-access";
import { PageHeading } from "@/components/common/page-heading";
import { Card, CardContent } from "@/components/ui/card";
import { MessageForm } from "@/components/messaging/message-form";

export const dynamic = "force-dynamic";
const ROLES = ["ADMIN", "TEACHER", "STUDENT"];

export default async function NewMessagePage() {
  const user = await requireSession();
  if (user.schoolId == null || !ROLES.includes(user.role)) notFound();

  const contacts = await messagingContacts(scopedDb(user.schoolId), user);

  return (
    <>
      <PageHeading title="Nouveau message" subtitle="Les messages sont privés et visibles uniquement par les deux participants." />
      <Card>
        <CardContent>
          {contacts.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">Aucun destinataire n’est disponible selon vos classes et votre rôle.</p>
          ) : (
            <MessageForm contacts={contacts} />
          )}
        </CardContent>
      </Card>
    </>
  );
}
