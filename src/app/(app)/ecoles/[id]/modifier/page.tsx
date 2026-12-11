import { notFound } from "next/navigation";
import { requireSession } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { PageHeading } from "@/components/common/page-heading";
import { SchoolEditForm } from "@/components/forms/school-edit-form";

export const dynamic = "force-dynamic";

export default async function EditSchoolPage({ params }: { params: { id: string } }) {
  const user = await requireSession();
  if (user.role !== "SUPER_ADMIN") notFound();

  const id = Number(params.id);
  if (!Number.isInteger(id) || id <= 0) notFound();
  const school = await prisma.school.findUnique({
    where: { id },
    select: { id: true, name: true, status: true, plan: true, subscriptionEnd: true },
  });
  if (!school) notFound();

  return (
    <>
      <PageHeading title="Modifier une école" subtitle={school.name} />
      <SchoolEditForm
        school={{
          ...school,
          subscriptionEnd: school.subscriptionEnd?.toISOString().slice(0, 10) ?? "",
        }}
      />
    </>
  );
}
