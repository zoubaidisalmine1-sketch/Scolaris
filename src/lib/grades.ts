/** Calculs de notes : tout est sur 20, pondéré par les coefficients. */

export type SubjectInfo = { id: number; name: string; coefficient: number };
export type GradeRow = { studentId: number; subjectId: number; value: number; weight: number };

const r2 = (n: number) => Math.round(n * 100) / 100;

export function fmtNote(n: number | null | undefined) {
  return n == null ? "—" : n.toFixed(2).replace(".", ",");
}

export function weighted(items: { value: number; weight: number }[]) {
  const total = items.reduce((a, i) => a + i.weight, 0);
  return total > 0 ? r2(items.reduce((a, i) => a + i.value * i.weight, 0) / total) : null;
}

export type StudentResult = {
  studentId: number;
  subjectAvgs: Record<number, number | null>;
  general: number | null;
  rank: number | null;
};

/**
 * - moyenne par matière = moyenne des notes pondérées par le coefficient de chaque évaluation
 * - moyenne générale = moyenne des matières pondérées par leur coefficient
 * - moyenne de classe = moyenne des moyennes des élèves
 * - rang : 1 = meilleure moyenne ; à égalité, même rang
 */
export function computeReport(args: { studentIds: number[]; subjects: SubjectInfo[]; grades: GradeRow[] }) {
  const { studentIds, subjects, grades } = args;

  const bucket = new Map<string, { value: number; weight: number }[]>();
  for (const g of grades) {
    const key = `${g.studentId}:${g.subjectId}`;
    const list = bucket.get(key) ?? [];
    list.push({ value: g.value, weight: g.weight });
    bucket.set(key, list);
  }

  const rows: StudentResult[] = studentIds.map((studentId) => {
    const subjectAvgs: Record<number, number | null> = {};
    const items: { value: number; weight: number }[] = [];
    for (const s of subjects) {
      const avg = weighted(bucket.get(`${studentId}:${s.id}`) ?? []);
      subjectAvgs[s.id] = avg;
      if (avg != null) items.push({ value: avg, weight: s.coefficient });
    }
    return { studentId, subjectAvgs, general: weighted(items), rank: null };
  });

  const ranked = rows.filter((r) => r.general != null);
  for (const r of ranked) r.rank = 1 + ranked.filter((o) => o.general! > r.general!).length;

  const mean = (xs: number[]) => (xs.length ? r2(xs.reduce((a, b) => a + b, 0) / xs.length) : null);
  const classSubjectAvgs: Record<number, number | null> = {};
  for (const s of subjects) {
    classSubjectAvgs[s.id] = mean(rows.map((r) => r.subjectAvgs[s.id]).filter((v): v is number => v != null));
  }

  return {
    rows,
    classSubjectAvgs,
    classGeneral: mean(ranked.map((r) => r.general!)),
    rankedCount: ranked.length,
  };
}

/** Appréciation générée à partir de la moyenne (non saisie à la main). */
export function appreciation(avg: number | null) {
  if (avg == null) return "—";
  if (avg >= 16) return "Excellent travail";
  if (avg >= 14) return "Très bien";
  if (avg >= 12) return "Bien";
  if (avg >= 10) return "Assez bien";
  if (avg >= 8) return "Passable, des efforts sont nécessaires";
  return "Insuffisant, travail à renforcer";
}

export function rankLabel(rank: number | null, total: number) {
  return rank == null ? "—" : `${rank}${rank === 1 ? "er" : "e"} / ${total}`;
}

export const EVAL_TYPES: Record<string, string> = {
  DEVOIR: "Devoir",
  CONTROLE: "Contrôle",
  ORAL: "Oral",
  TP: "TP",
};
