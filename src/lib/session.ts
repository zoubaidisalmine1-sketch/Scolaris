import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "./auth";
import { scopedDb } from "./scoped-db";

export async function requireSession() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/login");
  return session.user;
}

/** Pour toute page métier : renvoie l'utilisateur + un client Prisma filtré sur SON école. */
export async function requireSchoolDb() {
  const user = await requireSession();
  if (user.schoolId == null) redirect("/dashboard");
  return { user, db: scopedDb(user.schoolId) };
}
