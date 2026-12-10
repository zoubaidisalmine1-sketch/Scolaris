import { Badge } from "@/components/ui/badge";

export function ActiveBadge({ active }: { active: boolean }) {
  return <Badge variant={active ? "success" : "neutral"}>{active ? "Actif" : "Inactif"}</Badge>;
}

const ENROLLMENT: Record<string, { label: string; variant: "success" | "warning" | "neutral" }> = {
  INSCRIT: { label: "Inscrit", variant: "success" },
  EN_ATTENTE: { label: "En attente", variant: "warning" },
  ANNULE: { label: "Annulée", variant: "neutral" },
};

export function EnrollmentBadge({ status }: { status: string }) {
  const s = ENROLLMENT[status] ?? { label: status, variant: "neutral" as const };
  return <Badge variant={s.variant}>{s.label}</Badge>;
}
