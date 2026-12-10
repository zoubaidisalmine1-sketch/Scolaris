"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdminAction } from "@/lib/guards";
import { logAudit } from "@/lib/audit";
import { notify } from "@/lib/notify";
import { formatDate } from "@/lib/format";
import { displayStatus, fmtMoney, METHODS, nextNumbers, PAYMENT_TYPES, remaining, round2 } from "@/lib/payments";
import { fail, formToObject, zodErrors, type FormState } from "@/lib/form-state";
import { chargeSchema, recordSchema } from "@/lib/validations/payment";

const DAY = 86400000;

/**
 * Création d'échéances (scolarité, cantine, transport, activité) pour un élève ou pour toute une classe.
 * Réservé à l'Admin de l'école. Chaque échéance reçoit une référence unique dans l'école.
 */
export async function createCharge(_prev: FormState, formData: FormData): Promise<FormState> {
  const { user, schoolId, db } = await requireAdminAction();
  const raw = formToObject(formData);
  const parsed = chargeSchema.safeParse(raw);
  if (!parsed.success) return zodErrors(parsed.error, raw);
  const d = parsed.data;

  const [kind, idText] = d.target.split("-");
  const id = Number(idText);

  const students = await db.student.findMany({
    where: kind === "ELEVE" ? { id, status: "ACTIF" } : { classId: id, status: "ACTIF" },
    select: { id: true, parentId: true },
  });
  if (students.length === 0) {
    const msg = kind === "ELEVE" ? "Élève introuvable ou inactif." : "Aucun élève actif dans cette classe.";
    return fail(msg, { target: [msg] }, raw);
  }

  // Une échéance est toujours rattachée à un parent : on ignore les élèves sans parent.
  const billable = students.filter((s) => s.parentId != null);
  const skipped = students.length - billable.length;
  if (billable.length === 0) {
    const msg = "Aucun parent n’est rattaché à cet élève (ou à ces élèves). Rattachez d’abord un parent depuis la fiche élève.";
    return fail(msg, { target: [msg] }, raw);
  }

  const existing = (await db.payment.findMany({ select: { receiptNumber: true } })).map((p) => p.receiptNumber);
  const numbers = nextNumbers(existing, `FAC-${d.dueDate.getUTCFullYear()}-`, billable.length);

  await db.payment.createMany({
    data: billable.map((s, i) => ({
      schoolId, studentId: s.id, parentId: s.parentId!, amount: round2(d.amount), paidAmount: 0, type: d.type,
      status: "IMPAYE", dueDate: d.dueDate, receiptNumber: numbers[i],
    })),
  });

  await logAudit({
    db, schoolId, userId: user.id, action: "ECHEANCE_CREEE", entity: "Payment",
    meta: { type: d.type, montant: d.amount, nombre: billable.length },
  });
  revalidatePath("/paiements");
  redirect(`/paiements?cree=${billable.length}&ignores=${skipped}`);
}

/**
 * Enregistre un encaissement (total ou partiel) : crée un reçu numéroté, met à jour l'échéance,
 * puis prévient automatiquement le parent (notification in-app).
 */
export async function recordPayment(_prev: FormState, formData: FormData): Promise<FormState> {
  const { user, schoolId, db } = await requireAdminAction();
  const raw = formToObject(formData);
  const parsed = recordSchema.safeParse(raw);
  if (!parsed.success) return zodErrors(parsed.error, raw);
  const d = parsed.data;
  const amount = round2(d.amount);

  try {
    const result = await db.$transaction(async (tx) => {
      // Relecture dans la transaction : le reste à payer doit être celui d'AU MOMENT de l'encaissement.
      const payment = await tx.payment.findFirst({ where: { id: d.paymentId }, include: { student: true, parent: true } });
      if (!payment) return { ok: false as const, error: "Échéance introuvable.", field: undefined };

      const rest = remaining(payment);
      if (rest <= 0) return { ok: false as const, error: "Cette échéance est déjà soldée.", field: "amount" as string | undefined };
      if (amount > rest + 0.001) return { ok: false as const, error: `Le montant dépasse le reste à payer (${fmtMoney(rest)}).`, field: "amount" as string | undefined };

      const numbers = (await tx.paymentReceipt.findMany({ select: { number: true } })).map((r) => r.number);
      const [number] = nextNumbers(numbers, `REC-${d.paidAt.getUTCFullYear()}-`, 1);

      const newPaid = round2(payment.paidAmount + amount);
      const balanceAfter = round2(payment.amount - newPaid);

      const receipt = await tx.paymentReceipt.create({
        data: { schoolId, paymentId: payment.id, number, amount, method: d.method, paidAt: d.paidAt, balanceAfter, recordedBy: Number(user.id) },
      });
      await tx.payment.update({
        where: { id: payment.id },
        data: { paidAmount: newPaid, status: balanceAfter <= 0 ? "PAYE" : "PARTIEL", paidAt: d.paidAt },
      });

      // Notification automatique au parent après chaque paiement.
      await notify(tx, schoolId, [{
        userId: payment.parent.userId, type: "PAIEMENT", link: `/paiements/${payment.id}`,
        title: `Paiement enregistré pour ${payment.student.firstName}`,
        message: `${fmtMoney(amount)} reçus (${PAYMENT_TYPES[payment.type] ?? payment.type}) — reçu ${number}. ${
          balanceAfter <= 0 ? "L’échéance est soldée." : `Reste à payer : ${fmtMoney(balanceAfter)}.`
        }`,
      }]);

      return { ok: true as const, receipt };
    });

    if (!result.ok) {
      return fail(result.error, result.field ? { [result.field]: [result.error] } : undefined, raw);
    }

    await logAudit({
      db, schoolId, userId: user.id, action: "PAIEMENT_ENREGISTRE", entity: "PaymentReceipt", entityId: result.receipt.id,
      meta: { montant: amount, mode: d.method },
    });
    revalidatePath("/paiements");
    revalidatePath(`/paiements/${d.paymentId}`);
    revalidatePath("/notifications");
    revalidatePath("/dashboard");

    return {
      ok: true,
      message: `Paiement de ${fmtMoney(amount)} enregistré. Reçu ${result.receipt.number} ; le parent a été prévenu.`,
      link: { href: `/paiements/recus/${result.receipt.id}`, label: "Voir le reçu" },
    };
  } catch (e) {
    if ((e as { code?: string }).code === "P2002") return fail("Conflit de numérotation du reçu. Réessayez.", undefined, raw);
    throw e;
  }
}

const reminderText = (p: { type: string; amount: number; paidAmount: number; dueDate: Date; student: { firstName: string } }) =>
  `Rappel : ${PAYMENT_TYPES[p.type] ?? p.type} de ${p.student.firstName} — reste ${fmtMoney(remaining(p))} à payer, échéance du ${formatDate(p.dueDate)} dépassée.`;

/** Relance d'un parent pour UNE échéance en retard (au plus une fois par 24 h). */
export async function sendReminder(formData: FormData): Promise<void> {
  const { user, schoolId, db } = await requireAdminAction();
  const id = Number(formData.get("id"));
  if (!Number.isInteger(id)) return;

  const p = await db.payment.findFirst({ where: { id }, include: { student: true, parent: true } });
  if (!p || displayStatus(p) !== "EN_RETARD") return;
  if (p.lastReminderAt && Date.now() - +p.lastReminderAt < DAY) return;

  await db.$transaction(async (tx) => {
    await notify(tx, schoolId, [{ userId: p.parent.userId, type: "RAPPEL", link: `/paiements/${p.id}`, title: "Rappel de paiement", message: reminderText(p) }]);
    await tx.payment.update({ where: { id: p.id }, data: { lastReminderAt: new Date() } });
  });

  await logAudit({ db, schoolId, userId: user.id, action: "RELANCE_ENVOYEE", entity: "Payment", entityId: p.id });
  revalidatePath("/paiements");
  revalidatePath(`/paiements/${p.id}`);
}

/** Relance tous les parents ayant une échéance en retard (au plus une relance par semaine et par échéance). */
export async function remindOverdue(): Promise<void> {
  const { user, schoolId, db } = await requireAdminAction();
  const today = new Date(`${new Date().toISOString().slice(0, 10)}T00:00:00.000Z`);

  const overdue = await db.payment.findMany({
    where: { status: { not: "PAYE" }, dueDate: { lt: today } },
    include: { student: true, parent: true },
  });
  const due = overdue.filter((p) => remaining(p) > 0 && (!p.lastReminderAt || Date.now() - +p.lastReminderAt >= 7 * DAY));
  if (due.length === 0) return;

  await db.$transaction(async (tx) => {
    await notify(tx, schoolId, due.map((p) => ({
      userId: p.parent.userId, type: "RAPPEL", link: `/paiements/${p.id}`, title: "Rappel de paiement", message: reminderText(p),
    })));
    await tx.payment.updateMany({ where: { id: { in: due.map((p) => p.id) } }, data: { lastReminderAt: new Date() } });
  });

  await logAudit({ db, schoolId, userId: user.id, action: "RELANCES_ENVOYEES", entity: "Payment", meta: { nombre: due.length } });
  revalidatePath("/paiements");
}
