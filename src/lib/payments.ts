export const PAYMENT_TYPES: Record<string, string> = {
  SCOLARITE: "Scolarité",
  SCOLARITE_S1: "Scolarité — Semestre 1",
  SCOLARITE_S2: "Scolarité — Semestre 2",
  CANTINE: "Cantine",
  TRANSPORT: "Transport",
  ACTIVITE: "Activité",
};

export const CHARGE_TYPES: Record<string, string> = {
  SCOLARITE_S1: "Scolarité — Semestre 1",
  SCOLARITE_S2: "Scolarité — Semestre 2",
  SCOLARITE_BOTH: "Scolarité — Les deux semestres",
  CANTINE: "Cantine",
  TRANSPORT: "Transport",
  ACTIVITE: "Activité",
};

export type TuitionSemester = "SCOLARITE_S1" | "SCOLARITE_S2";

export function tuitionSemesterAmount(level: string, semester: TuitionSemester) {
  const levelNumber = Number(/^\s*(\d+)/.exec(level)?.[1]);
  if (!Number.isInteger(levelNumber) || levelNumber < 1) return null;
  const base = semester === "SCOLARITE_S1" ? 500 : 400;
  return base + (levelNumber - 1) * 100;
}

export const isTuitionPayment = (type: string) =>
  type === "SCOLARITE" || type === "SCOLARITE_S1" || type === "SCOLARITE_S2";

export const METHODS: Record<string, string> = {
  ESPECES: "Espèces",
  CHEQUE: "Chèque",
  VIREMENT: "Virement",
  CARTE: "Carte bancaire",
};

export const round2 = (n: number) => Math.round(n * 100) / 100;

/** Montant en dinars tunisiens, avec décimales seulement si nécessaire. */
export function fmtMoney(n: number) {
  const whole = Number.isInteger(round2(n));
  return `${new Intl.NumberFormat("fr-FR", { minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: 2 }).format(round2(n))} TND`;
}

export const remaining = (p: { amount: number; paidAmount: number }) => round2(Math.max(0, p.amount - p.paidAmount));

export type DisplayStatus = "PAYE" | "PARTIEL" | "IMPAYE" | "EN_RETARD";

export const STATUS_LABEL: Record<DisplayStatus, string> = {
  PAYE: "Payé",
  PARTIEL: "Partiel",
  IMPAYE: "À payer",
  EN_RETARD: "En retard",
};

/** Soldé → payé ; reste dû et échéance dépassée → en retard ; sinon partiel / à payer. */
export function displayStatus(p: { amount: number; paidAmount: number; dueDate: Date }, now = new Date()): DisplayStatus {
  if (remaining(p) <= 0) return "PAYE";
  if (p.dueDate.toISOString().slice(0, 10) < now.toISOString().slice(0, 10)) return "EN_RETARD";
  return p.paidAmount > 0 ? "PARTIEL" : "IMPAYE";
}

/**
 * Numéros consécutifs « PREFIXE0001 » en continuant après le plus grand numéro déjà utilisé dans l'école
 * (quel que soit son format) : garantit l'unicité par école.
 */
export function nextNumbers(existing: string[], prefix: string, count: number) {
  let max = 0;
  for (const n of existing) {
    const m = /(\d+)$/.exec(n);
    if (m) max = Math.max(max, parseInt(m[1], 10));
  }
  return Array.from({ length: count }, (_, i) => `${prefix}${String(max + 1 + i).padStart(4, "0")}`);
}
