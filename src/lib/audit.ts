import type { ScopedDb } from "./scoped-db";

export async function logAudit(args: {
  db: Pick<ScopedDb, "auditLog">;
  schoolId: number;
  userId: string;
  action: string;
  entity: string;
  entityId?: number;
  meta?: Record<string, unknown>;
}) {
  await args.db.auditLog.create({
    data: {
      schoolId: args.schoolId,
      userId: Number(args.userId),
      action: args.action,
      entity: args.entity,
      entityId: args.entityId ?? null,
      meta: args.meta ? JSON.stringify(args.meta) : null,
    },
  });
}
