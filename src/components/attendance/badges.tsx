import { Badge } from "@/components/ui/badge";

type Variant = "success" | "warning" | "danger" | "primary" | "neutral";

const ATTENDANCE: Record<string, { label: string; variant: Variant }> = {
  PRESENT: { label: "Présent", variant: "success" },
  ABSENT_JUSTIFIE: { label: "Absent justifié", variant: "warning" },
  ABSENT_NON_JUSTIFIE: { label: "Absent non justifié", variant: "danger" },
  RETARD: { label: "Retard", variant: "primary" },
};

const SANCTION: Record<string, { label: string; variant: Variant }> = {
  AVERTISSEMENT: { label: "Avertissement", variant: "warning" },
  RETENUE: { label: "Retenue", variant: "primary" },
  EXCLUSION: { label: "Exclusion", variant: "danger" },
};

export function AttendanceBadge({ status }: { status: string }) {
  const s = ATTENDANCE[status] ?? { label: status, variant: "neutral" as Variant };
  return <Badge variant={s.variant}>{s.label}</Badge>;
}

export function SanctionBadge({ type }: { type: string }) {
  const s = SANCTION[type] ?? { label: type, variant: "neutral" as Variant };
  return <Badge variant={s.variant}>{s.label}</Badge>;
}
