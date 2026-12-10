/** Les dates de naissance / d'inscription sont stockées à minuit UTC : on les affiche en UTC. */
export function formatDate(d: Date | null | undefined) {
  return d ? new Intl.DateTimeFormat("fr-FR", { timeZone: "UTC" }).format(d) : "—";
}

export function toInputDate(d: Date | null | undefined) {
  return d ? d.toISOString().slice(0, 10) : "";
}

export function todayInput() {
  return new Date().toISOString().slice(0, 10);
}

export function formatDateTime(d: Date | null | undefined) {
  return d
    ? new Intl.DateTimeFormat("fr-FR", { dateStyle: "short", timeStyle: "short", timeZone: "Africa/Tunis" }).format(d)
    : "—";
}
