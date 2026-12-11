import { cache } from "react";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "./auth";
import { prisma } from "./prisma";
import { scopedDb } from "./scoped-db";

export async function schoolAccessAllowed(schoolId: number) {
  const school = await prisma.school.findUnique({
    where: { id: schoolId },
    select: { status: true },
  });
  return !!school && school.status !== "suspended" && school.status !== "archived";
}

export const requireSession = cache(async function requireSession() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/login");
  if (session.user.schoolId != null && !(await schoolAccessAllowed(session.user.schoolId))) {
    redirect("/session-revoquee");
  }
  return session.user;
});

/** Pour toute page métier : renvoie l'utilisateur + un client Prisma filtré sur SON école. */
export async function requireSchoolDb() {
  const user = await requireSession();
  if (user.schoolId == null) redirect("/dashboard");
  return { user, db: scopedDb(user.schoolId) };
}
