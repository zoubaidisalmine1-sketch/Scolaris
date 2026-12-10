import { notFound } from "next/navigation";
import { requireSession } from "@/lib/session";
import { PageHeading } from "@/components/common/page-heading";
import { AttendanceList } from "@/components/attendance/attendance-list";

export const dynamic = "force-dynamic";

export default async function RetardsPage({
  searchParams,
}: { searchParams: { q?: string; classe?: string; eleve?: string; du?: string; au?: string; page?: string } }) {
  const user = await requireSession();
  if (user.schoolId == null || user.role === "SUPER_ADMIN") notFound();

  return (
    <>
      <PageHeading
        title="Retards"
        subtitle={
          user.role === "PARENT" ? "Les retards de vos enfants."
          : user.role === "STUDENT" ? "Vos retards."
          : "Retards enregistrés lors des appels, avec le cumul par élève."
        }
      />
      <AttendanceList user={user} mode="RETARDS" searchParams={searchParams} basePath="/retards" />
    </>
  );
}
