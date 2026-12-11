import { prisma } from "./prisma";

/**
 * Isolation multi-écoles : un SEUL endroit applique le filtre schoolId.
 * Toute requête métier passe par scopedDb(session.schoolId) ; le schoolId
 * vient de la session signée, jamais de l'URL ni d'un paramètre.
 *
 * Note : pour les écritures, utiliser les champs scalaires (classId, studentId…)
 * et non les `connect` imbriqués, schoolId est injecté automatiquement.
 */
const SCOPED_MODELS = new Set([
  "User", "Student", "Parent", "Teacher", "SchoolClass", "Subject",
  "TeacherAssignment", "Attendance", "Grade", "Homework", "Control",
  "Payment", "Announcement", "CalendarEvent", "Schedule", "AuditLog",
  "Enrollment", "TeacherSubject", "Sanction", "Notification", "HomeworkCompletion", "PaymentReceipt", "HomeworkSubmission",
  "DirectConversation", "DirectMessage",
]);

const WHERE_OPS = new Set([
  "findMany", "findFirst", "findFirstOrThrow", "findUnique", "findUniqueOrThrow",
  "count", "aggregate", "groupBy", "update", "updateMany", "delete", "deleteMany",
]);

export function scopedDb(schoolId: number) {
  if (!Number.isInteger(schoolId)) throw new Error("schoolId invalide");

  return prisma.$extends({
    name: "school-scope",
    query: {
      $allModels: {
        async $allOperations({ model, operation, args, query }) {
          if (!SCOPED_MODELS.has(model)) return query(args);
          const a = (args ?? {}) as any;

          if (WHERE_OPS.has(operation)) {
            a.where = { ...(a.where ?? {}), schoolId };
          } else if (operation === "create") {
            a.data = { ...a.data, schoolId };
          } else if (operation === "createMany") {
            a.data = Array.isArray(a.data)
              ? a.data.map((d: object) => ({ ...d, schoolId }))
              : { ...a.data, schoolId };
          } else if (operation === "upsert") {
            a.where = { ...(a.where ?? {}), schoolId };
            a.create = { ...a.create, schoolId };
          }
          return query(a);
        },
      },
    },
  });
}

export type ScopedDb = ReturnType<typeof scopedDb>;
