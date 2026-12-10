import { currentSchoolYear } from "./school-year";

export type Trimester = "T1" | "T2" | "T3";

export const TRIMESTERS: { value: Trimester; label: string }[] = [
  { value: "T1", label: "1er trimestre" },
  { value: "T2", label: "2ème trimestre" },
  { value: "T3", label: "3ème trimestre" },
];

export const trimesterLabel = (t: string) => TRIMESTERS.find((x) => x.value === t)?.label ?? t;

/** T1 : septembre à décembre · T2 : janvier à mars · T3 : avril à août. */
export function trimesterOf(d: Date): Trimester {
  const m = d.getUTCMonth();
  if (m >= 8) return "T1";
  if (m <= 2) return "T2";
  return "T3";
}

export function parseTrimester(v?: string): Trimester {
  return v === "T1" || v === "T2" || v === "T3" ? v : trimesterOf(new Date());
}

/** Bornes de l'année scolaire (1er septembre → 1er septembre suivant). */
export function schoolYearBounds(year = currentSchoolYear()) {
  const y = Number(year.slice(0, 4));
  return { gte: new Date(`${y}-09-01T00:00:00.000Z`), lt: new Date(`${y + 1}-09-01T00:00:00.000Z`) };
}

export function trimesterBounds(t: Trimester, year = currentSchoolYear()) {
  const y = Number(year.slice(0, 4));
  if (t === "T1") return { gte: new Date(`${y}-09-01T00:00:00.000Z`), lt: new Date(`${y + 1}-01-01T00:00:00.000Z`) };
  if (t === "T2") return { gte: new Date(`${y + 1}-01-01T00:00:00.000Z`), lt: new Date(`${y + 1}-04-01T00:00:00.000Z`) };
  return { gte: new Date(`${y + 1}-04-01T00:00:00.000Z`), lt: new Date(`${y + 1}-09-01T00:00:00.000Z`) };
}
