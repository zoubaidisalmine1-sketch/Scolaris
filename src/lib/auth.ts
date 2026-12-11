import type { NextAuthOptions } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "./prisma";

const credentialsSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export const authOptions: NextAuthOptions = {
  session: { strategy: "jwt", maxAge: 60 * 60 * 8 },
  pages: { signIn: "/login" },
  providers: [
    Credentials({
      name: "E-mail et mot de passe",
      credentials: { email: {}, password: {} },
      async authorize(raw) {
        const parsed = credentialsSchema.safeParse(raw);
        if (!parsed.success) return null;

        const email = parsed.data.email.toLowerCase().trim();
        const user = await prisma.user.findUnique({ where: { email }, include: { school: true } });
        if (!user || !user.active) return null;

        const valid = await bcrypt.compare(parsed.data.password, user.password);
        if (!valid) return null;

        if (user.role !== "SUPER_ADMIN" && (user.school?.status === "suspended" || user.school?.status === "archived")) {
          throw new Error("SCHOOL_SUSPENDED");
        }

        return {
          id: String(user.id),
          name: user.name,
          email: user.email,
          role: user.role,
          schoolId: user.schoolId,
          schoolName: user.school?.name ?? null,
        };
      },
    }),
  ],
  callbacks: {
    // L'école et le rôle sont figés dans le jeton signé à la connexion.
    jwt({ token, user }) {
      if (user) {
        token.uid = user.id;
        token.role = user.role;
        token.schoolId = user.schoolId;
        token.schoolName = user.schoolName;
      }
      return token;
    },
    session({ session, token }) {
      session.user.id = token.uid;
      session.user.role = token.role;
      session.user.schoolId = token.schoolId;
      session.user.schoolName = token.schoolName;
      return session;
    },
  },
  events: {
    async signIn({ user }) {
      await prisma.auditLog.create({
        data: {
          schoolId: user.schoolId,
          userId: Number(user.id),
          action: "CONNEXION",
          entity: "User",
          entityId: Number(user.id),
        },
      });
    },
  },
};
