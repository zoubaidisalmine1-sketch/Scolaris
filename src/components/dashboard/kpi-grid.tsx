"use client";

import { motion, useReducedMotion } from "framer-motion";
import { Presentation, School, Users, Wallet, Building2, CircleCheck, PauseCircle, FlaskConical } from "lucide-react";
import { cn } from "@/lib/utils";
import { AnimatedMetric } from "@/components/common/animated-metric";

const ICONS = {
  users: Users,
  teachers: Presentation,
  classes: School,
  money: Wallet,
  schools: Building2,
  active: CircleCheck,
  trial: FlaskConical,
  suspended: PauseCircle,
} as const;

/** Teintes sobres : pastille discrète + filet latéral, sur une base neutre. */
const TONES = {
  blue: { chip: "bg-primary/10 text-primary ring-primary/15", bar: "bg-primary" },
  violet: { chip: "bg-primary/10 text-primary ring-primary/15", bar: "bg-primary" },
  emerald: { chip: "bg-success/10 text-success-foreground ring-success/15", bar: "bg-success" },
  amber: { chip: "bg-accent/10 text-accent-foreground ring-accent/15", bar: "bg-accent" },
} as const;
const ORDER = ["blue", "violet", "emerald", "amber"] as const;

export type KpiItem = {
  label: string;
  value: string;
  hint: string;
  icon: keyof typeof ICONS;
  /** Pourcentage 0-100 : affiche une barre de progression (seuils : 80 / 60). */
  progress?: number;
  /** Couleur d'accent ; par défaut, alternance automatique bleu/violet/vert/orange. */
  tone?: keyof typeof TONES;
};

export function KpiGrid({ items }: { items: KpiItem[] }) {
  const reduce = useReducedMotion();

  return (
    <motion.div
      className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
      initial={reduce ? false : "hidden"}
      animate="show"
      variants={{ show: { transition: { staggerChildren: 0.06 } } }}
    >
      {items.map((item, i) => {
        const Icon = ICONS[item.icon];
        const tone = TONES[item.tone ?? ORDER[i % ORDER.length]];
        const barColor =
          item.progress == null ? "" : item.progress >= 80 ? "bg-success" : item.progress >= 60 ? "bg-warning" : "bg-danger";
        return (
          <motion.div
            key={item.label}
            variants={{ hidden: { opacity: 0, y: 8 }, show: { opacity: 1, y: 0, transition: { duration: 0.35 } } }}
            className="group relative overflow-hidden rounded-2xl border bg-card p-5 shadow-card transition-all duration-200 hover:-translate-y-1 hover:shadow-card-hover"
          >
            <span className={cn("absolute left-0 top-0 h-full w-[3px]", tone.bar)} aria-hidden />

            <div className="flex items-center justify-between pl-2">
              <p className="text-sm text-muted-foreground">{item.label}</p>
              <span className={cn("flex size-10 items-center justify-center rounded-xl ring-1 ring-inset transition-transform duration-200 group-hover:scale-105", tone.chip)}>
                <Icon className="size-[18px]" aria-hidden />
              </span>
            </div>
            <p className="mt-4 pl-2 font-display text-3xl font-bold tabular-nums tracking-tight"><AnimatedMetric value={item.value} /></p>

            {item.progress != null && (
              <div
                className="mt-3 ml-2 h-1.5 overflow-hidden rounded-full bg-muted"
                role="progressbar"
                aria-valuenow={item.progress}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label={item.label}
              >
                <motion.div
                  className={cn("h-full rounded-full", barColor)}
                  initial={reduce ? false : { width: 0 }}
                  animate={{ width: `${Math.min(100, item.progress)}%` }}
                  transition={{ duration: 0.9, ease: "easeOut" }}
                />
              </div>
            )}

            <p className="mt-2 pl-2 text-xs text-muted-foreground">{item.hint}</p>
          </motion.div>
        );
      })}
    </motion.div>
  );
}
