import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/guards";
import { PageHeading } from "@/components/common/page-heading";
import { SettingsForm } from "@/components/forms/settings-form";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const { user, schoolId, db } = await requireAdmin();
  const [school, account] = await Promise.all([
    prisma.school.findUnique({ where: { id: schoolId }, select: { name: true } }),
    db.user.findFirst({ where: { id: Number(user.id) }, select: { name: true, email: true } }),
  ]);
  if (!school || !account) notFound();

  return (
    <>
      <PageHeading title="Paramètres" subtitle="Gérez les informations de votre école et votre compte administrateur." />
      <SettingsForm schoolName={school.name} adminName={account.name} adminEmail={account.email} />
    </>
  );
}
