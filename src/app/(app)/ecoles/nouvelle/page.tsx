import Link from "next/link";
import { notFound } from "next/navigation";
import { requireSession } from "@/lib/session";
import { PageHeading } from "@/components/common/page-heading";
import { SchoolForm } from "@/components/forms/school-form";
import { buttonVariants } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export default async function NewSchoolPage() {
  const user = await requireSession();
  if (user.role !== "SUPER_ADMIN") notFound();

  return (
    <>
      <PageHeading
        title="Ajouter une école"
        subtitle="Un compte administrateur sera créé pour permettre à l’école de gérer son établissement."
        actions={<Link href="/ecoles" className={buttonVariants({ variant: "outline" })}>Retour aux écoles</Link>}
      />
      <SchoolForm />
    </>
  );
}
