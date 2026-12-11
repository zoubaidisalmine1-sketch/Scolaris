import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { AnimatedMetric } from "@/components/common/animated-metric";

export type Stat = {
  label: string;
  value: string;
  hint?: string;
  icon: LucideIcon;
  tone?: "primary" | "violet" | "success" | "warning" | "danger";
};

const TONE = {
  primary: { chip: "bg-primary/10 text-primary", accent: "bg-primary" },
  violet: { chip: "bg-primary/10 text-primary", accent: "bg-primary" },
  success: { chip: "bg-success/10 text-success-foreground", accent: "bg-success" },
  warning: { chip: "bg-accent/10 text-accent-foreground", accent: "bg-accent" },
  danger: { chip: "bg-danger/10 text-danger-foreground", accent: "bg-danger" },
} as const;

const ORDER = ["primary", "violet", "success", "warning"] as const;

/** Cartes de chiffres clés (même style que le dashboard Admin). */
export function StatGrid({ items, cols = 4 }: { items: Stat[]; cols?: 4 | 5 }) {
  return (
    <div className={cn("grid gap-4 sm:grid-cols-2", cols === 5 ? "xl:grid-cols-5" : "xl:grid-cols-4")}>
      {items.map((item, i) => {
        const Icon = item.icon;
        const tone = TONE[item.tone ?? ORDER[i % ORDER.length]];
        return (
          <div
            key={item.label}
            className="group relative overflow-hidden rounded-2xl border bg-card p-5 shadow-card transition-all duration-200 hover:-translate-y-1 hover:shadow-card-hover"
          >
            <span className={cn("absolute left-0 top-0 h-full w-[3px]", tone.accent)} aria-hidden />
            <div className="flex items-center justify-between pl-2">
              <p className="text-sm font-medium text-muted-foreground">{item.label}</p>
              <span className={cn("flex size-10 items-center justify-center rounded-xl transition-transform duration-200 group-hover:scale-105", tone.chip)}>
                <Icon className="size-[18px]" aria-hidden />
              </span>
            </div>
            <p className="mt-4 pl-2 font-display text-3xl font-bold tabular-nums tracking-tight"><AnimatedMetric value={item.value} /></p>
            {item.hint && <p className="mt-2 pl-2 text-xs text-muted-foreground">{item.hint}</p>}
          </div>
        );
      })}
    </div>
  );
}
