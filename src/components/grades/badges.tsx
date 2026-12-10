import { Badge } from "@/components/ui/badge";
import { EVAL_TYPES } from "@/lib/grades";

const VARIANT: Record<string, "primary" | "warning" | "success" | "neutral"> = {
  DEVOIR: "neutral",
  CONTROLE: "primary",
  ORAL: "success",
  TP: "warning",
};

export function EvalTypeBadge({ type }: { type: string }) {
  return <Badge variant={VARIANT[type] ?? "neutral"}>{EVAL_TYPES[type] ?? type}</Badge>;
}

/** Note sur 20 : en rouge sous la moyenne. */
export function Note({ value }: { value: number | null | undefined }) {
  if (value == null) return <span className="text-muted-foreground">—</span>;
  return (
    <span className={`tabular-nums ${value < 10 ? "text-danger-foreground" : ""}`}>
      {value.toFixed(2).replace(".", ",")}
    </span>
  );
}
