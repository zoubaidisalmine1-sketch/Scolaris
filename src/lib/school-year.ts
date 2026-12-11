/** Année scolaire courante (de septembre à août) : « 2026-2027 ». */
export function currentSchoolYear(d: Date = new Date()) {
  const y = d.getFullYear();
  return d.getMonth() >= 7 ? `${y}-${y + 1}` : `${y - 1}-${y}`;
}

export function schoolYearForDate(d: Date) {
  const y = d.getUTCFullYear();
  const start = d.getUTCMonth() >= 7 ? y : y - 1;
  return `${start}-${start + 1}`;
}

export function schoolYearOptions(d: Date = new Date()) {
  const start = Number(currentSchoolYear(d).slice(0, 4));
  return [`${start - 1}-${start}`, `${start}-${start + 1}`, `${start + 1}-${start + 2}`];
}
