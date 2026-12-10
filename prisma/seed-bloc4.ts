/**
 * Complète les paiements pour le Bloc 4 (idempotent) :
 * crée un reçu numéroté pour chaque paiement déjà encaissé qui n'en a pas.
 */
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const schools = await prisma.school.findMany();

  for (const school of schools) {
    const sid = school.id;
    const admin = await prisma.user.findFirst({ where: { schoolId: sid, role: "ADMIN" } });

    const payments = await prisma.payment.findMany({
      where: { schoolId: sid, paidAmount: { gt: 0 }, receipts: { none: {} } },
      orderBy: [{ paidAt: "asc" }, { id: "asc" }],
    });

    const existing = await prisma.paymentReceipt.findMany({ where: { schoolId: sid }, select: { number: true } });
    let seq = existing.reduce((max, r) => Math.max(max, parseInt(/(\d+)$/.exec(r.number)?.[1] ?? "0", 10)), 0);

    for (const p of payments) {
      seq++;
      const paidAt = p.paidAt ?? p.dueDate;
      await prisma.paymentReceipt.create({
        data: {
          schoolId: sid, paymentId: p.id, number: `REC-${paidAt.getUTCFullYear()}-${String(seq).padStart(4, "0")}`,
          amount: p.paidAmount, method: "ESPECES", paidAt, balanceAfter: Math.max(0, p.amount - p.paidAmount),
          recordedBy: admin?.id ?? 0,
        },
      });
    }
    console.log(`  ${school.name} : ${payments.length} reçu(s) créé(s)`);
  }
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
