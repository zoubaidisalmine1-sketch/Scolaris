"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdminAction } from "@/lib/guards";
import { logAudit } from "@/lib/audit";
import { notify } from "@/lib/notify";
import { formatDate } from "@/lib/format";
import { displayStatus, fmtMoney, isTuitionPayment, METHODS, nextNumbers, PAYMENT_TYPES, remaining, round2, tuitionSemesterAmount, type TuitionSemester } from "@/lib/payments";
import { checkClassRoom } from "@/lib/school-rules";
import { currentSchoolYear, schoolYearForDate } from "@/lib/school-year";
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
  const schoolYear = schoolYearForDate(d.dueDate);
  const classTarget = kind === "CLASSE"
    ? await db.schoolClass.findFirst({ where: { id }, select: { id: true, level: true } })
    : null;
  if (kind === "CLASSE" && !classTarget) return fail("Classe introuvable.", { target: ["Classe introuvable."] }, raw);

  const students = await db.student.findMany({
    where: kind === "ELEVE" ? { id, status: "ACTIF" } : {
      status: "ACTIF",
      OR: [
        { classId: id },
        { enrollments: { some: { classId: id, schoolYear, status: "EN_ATTENTE" } } },
      ],
    },
    select: {
      id: true,
      parentId: true,
      schoolClass: { select: { level: true } },
      enrollments: {
        where: { schoolYear, status: "EN_ATTENTE", ...(kind === "CLASSE" ? { classId: id } : {}) },
        orderBy: { createdAt: "desc" },
        take: 1,
        select: { schoolClass: { select: { level: true } } },
      },
    },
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

  const tuitionCharge = d.type.startsWith("SCOLARITE");
  const semesters: TuitionSemester[] = d.type === "SCOLARITE_S1"
    ? ["SCOLARITE_S1"]
    : d.type === "SCOLARITE_S2"
      ? ["SCOLARITE_S2"]
      : ["SCOLARITE_S1", "SCOLARITE_S2"];
  const tuitionAmounts = new Map<number, Record<TuitionSemester, number>>();
  if (tuitionCharge) {
    for (const student of billable) {
      const level = classTarget?.level ?? student.enrollments[0]?.schoolClass.level ?? student.schoolClass?.level;
      const first = level ? tuitionSemesterAmount(level, "SCOLARITE_S1") : null;
      const second = level ? tuitionSemesterAmount(level, "SCOLARITE_S2") : null;
      if (first == null || second == null) {
        const msg = `Le niveau de ${student.id === id && kind === "ELEVE" ? "cet élève" : "la classe"} doit commencer par un numéro pour calculer le tarif semestriel.`;
        return fail(msg, { target: [msg] }, raw);
      }
      tuitionAmounts.set(student.id, { SCOLARITE_S1: first, SCOLARITE_S2: second });
    }
  }

  const invoiceRows = billable.flatMap((student) => tuitionCharge
    ? semesters.map((semester) => ({
        studentId: student.id,
        parentId: student.parentId!,
        type: semester,
        amount: tuitionAmounts.get(student.id)![semester],
      }))
    : [{
        studentId: student.id,
        parentId: student.parentId!,
        type: d.type,
        amount: round2(d.amount),
      }]);

  let duplicateCount = 0;
  let rowsToCreate = invoiceRows;
  if (tuitionCharge) {
    const [startYear, endYear] = schoolYear.split("-").map(Number);
    const existing = await db.payment.findMany({
      where: {
        studentId: { in: billable.map((student) => student.id) },
        type: { in: semesters },
        dueDate: { gte: new Date(Date.UTC(startYear, 7, 1)), lt: new Date(Date.UTC(endYear, 7, 1)) },
      },
      select: { studentId: true, type: true },
    });
    const existingPairs = new Set(existing.map((payment) => `${payment.studentId}:${payment.type}`));
    rowsToCreate = invoiceRows.filter((row) => !existingPairs.has(`${row.studentId}:${row.type}`));
    duplicateCount = invoiceRows.length - rowsToCreate.length;
    if (rowsToCreate.length === 0) {
      const msg = "Les échéances sélectionnées existent déjà pour tous ces élèves.";
      return fail(msg, { type: [msg] }, raw);
    }
  }

  const existing = (await db.payment.findMany({ select: { receiptNumber: true } })).map((p) => p.receiptNumber);
  const numbers = nextNumbers(existing, `FAC-${d.dueDate.getUTCFullYear()}-`, rowsToCreate.length);

  await db.payment.createMany({
    data: rowsToCreate.map((row, i) => ({
      schoolId, studentId: row.studentId, parentId: row.parentId, amount: row.amount, paidAmount: 0, type: row.type,
      status: "IMPAYE", dueDate: d.dueDate, receiptNumber: numbers[i],
    })),
  });

  await logAudit({
    db, schoolId, userId: user.id, action: "ECHEANCE_CREEE", entity: "Payment",
    meta: { type: d.type, nombre: rowsToCreate.length, doublonsIgnores: duplicateCount },
  });
  revalidatePath("/paiements");
  redirect(`/paiements?cree=${rowsToCreate.length}&ignores=${skipped}&doublons=${duplicateCount}`);
}

/**
 * Enregistre un encaissement (total ou partiel) : crée un reçu numéroté, met à jour l'échéance,
 * confirme l'inscription en attente si un semestre de scolarité est soldé, puis prévient le parent.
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

      let enrollmentPromoted = false;
      let enrollmentPendingReason: string | null = null;
      if (isTuitionPayment(payment.type)) {
        const schoolYear = schoolYearForDate(payment.dueDate);
        const enrollment = await tx.enrollment.findFirst({
          where: { studentId: payment.studentId, schoolYear, status: "EN_ATTENTE" },
        });

        if (enrollment && balanceAfter > 0) {
          enrollmentPendingReason = `Il reste ${fmtMoney(balanceAfter)} à régler sur ce semestre.`;
        } else if (enrollment && payment.student.status !== "ACTIF") {
          enrollmentPendingReason = "L’élève est inactif. Réactivez-le pour valider son inscription.";
        } else if (enrollment) {
          enrollmentPendingReason = await checkClassRoom(tx, enrollment.classId, payment.studentId, schoolYear);
          if (!enrollmentPendingReason) {
            await tx.enrollment.update({
              where: { id: enrollment.id },
              data: { status: "INSCRIT" },
            });
            if (schoolYear === currentSchoolYear()) {
              await tx.student.update({
                where: { id: payment.studentId },
                data: { classId: enrollment.classId, schoolYear },
              });
            }
            enrollmentPromoted = true;
          }
        }
      }

      const enrollmentMessage = enrollmentPromoted
        ? " L’inscription de l’élève est maintenant confirmée."
        : enrollmentPendingReason
          ? ` L’inscription reste en attente : ${enrollmentPendingReason}`
          : "";

      await notify(tx, schoolId, [{
        userId: payment.parent.userId, type: "PAIEMENT", link: `/paiements/${payment.id}`,
        title: `Paiement enregistré pour ${payment.student.firstName}`,
        message: `${fmtMoney(amount)} reçus (${PAYMENT_TYPES[payment.type] ?? payment.type}) — reçu ${number}. ${
          balanceAfter <= 0 ? "L’échéance est soldée." : `Reste à payer : ${fmtMoney(balanceAfter)}.`
        }${enrollmentMessage}`,
      }]);

      return { ok: true as const, receipt, enrollmentPromoted, enrollmentPendingReason };
    });

    if (!result.ok) {
      return fail(result.error, result.field ? { [result.field]: [result.error] } : undefined, raw);
    }

    await logAudit({
      db, schoolId, userId: user.id, action: "PAIEMENT_ENREGISTRE", entity: "PaymentReceipt", entityId: result.receipt.id,
      meta: { montant: amount, mode: d.method, inscriptionAuto: result.enrollmentPromoted },
    });
    revalidatePath("/paiements");
    revalidatePath(`/paiements/${d.paymentId}`);
    revalidatePath("/notifications");
    revalidatePath("/dashboard");
    if (result.enrollmentPromoted) {
      revalidatePath("/inscriptions");
      revalidatePath("/eleves");
      revalidatePath("/classes");
    }

    const enrollmentMessage = result.enrollmentPromoted
      ? " L’élève a été automatiquement inscrit."
      : result.enrollmentPendingReason
        ? ` L’inscription reste en attente : ${result.enrollmentPendingReason}`
        : "";

    return {
      ok: true,
      message: `Paiement de ${fmtMoney(amount)} enregistré. Reçu ${result.receipt.number} ; le parent a été prévenu.${enrollmentMessage}`,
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
