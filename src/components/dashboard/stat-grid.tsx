import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export type Stat = {
  label: string;
  value: string;
  hint?: string;
  icon: LucideIcon;
  tone?: "primary" | "success" | "warning" | "danger";
};

const TONE = {
  primary: "bg-primary/10 text-primary",
  success: "bg-success/10 text-success-foreground",
  warning: "bg-warning/15 text-warning-foreground",
  danger: "bg-danger/10 text-danger-foreground",
} as const;

/** Cartes de chiffres clés (même style que le dashboard Admin). */
export function StatGrid({ items, cols = 4 }: { items: Stat[]; cols?: 4 | 5 }) {
  return (
    <div className={cn("grid gap-4 sm:grid-cols-2", cols === 5 ? "xl:grid-cols-5" : "xl:grid-cols-4")}>
      {items.map((item) => {
        const Icon = item.icon;
        return (
          <div key={item.label} className="rounded-2xl border bg-card p-5 shadow-card">
            <div className="flex items-center justify-between">
              <p className="text-sm text-muted-foreground">{item.label}</p>
              <span className={cn("flex size-8 items-center justify-center rounded-lg", TONE[item.tone ?? "primary"])}>
                <Icon className="size-4" aria-hidden />
              </span>
            </div>
            <p className="mt-3 text-3xl font-semibold tabular-nums tracking-tight">{item.value}</p>
            {item.hint && <p className="mt-2 text-xs text-muted-foreground">{item.hint}</p>}
          </div>
        );
      })}
    </div>
  );
}
