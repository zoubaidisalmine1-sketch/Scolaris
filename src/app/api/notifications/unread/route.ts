import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { scopedDb } from "@/lib/scoped-db";
import { schoolAccessAllowed } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getServerSession(authOptions);
  const user = session?.user;
  if (!user || user.schoolId == null) {
    return NextResponse.json({ unread: 0 }, { status: 401 });
  }
  if (!(await schoolAccessAllowed(user.schoolId))) {
    return NextResponse.json({ unread: 0 }, { status: 403 });
  }

  const db = scopedDb(user.schoolId);
  const userId = Number(user.id);
  const [unread, unreadMessages] = await Promise.all([
    db.notification.count({ where: { userId, readAt: null } }),
    ["ADMIN", "TEACHER", "STUDENT"].includes(user.role)
      ? db.directMessage.count({
          where: {
            senderId: { not: userId },
            readAt: null,
            conversation: { OR: [{ userAId: userId }, { userBId: userId }] },
          },
        })
      : Promise.resolve(0),
  ]);
  return NextResponse.json({ unread, unreadMessages });
}
