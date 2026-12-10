"use client";

import { motion, useReducedMotion } from "framer-motion";
import { Presentation, School, Users, Wallet, Building2, CircleCheck, PauseCircle, FlaskConical } from "lucide-react";
import { cn } from "@/lib/utils";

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

export type KpiItem = {
  label: string;
  value: string;
  hint: string;
  icon: keyof typeof ICONS;
  /** Pourcentage 0-100 : affiche une barre de progression (seuils : 80 / 60). */
  progress?: number;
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
      {items.map((item) => {
        const Icon = ICONS[item.icon];
        const barColor =
          item.progress == null ? "" : item.progress >= 80 ? "bg-success" : item.progress >= 60 ? "bg-warning" : "bg-danger";
        return (
          <motion.div
            key={item.label}
            variants={{ hidden: { opacity: 0, y: 8 }, show: { opacity: 1, y: 0, transition: { duration: 0.35 } } }}
            className="rounded-2xl border bg-card p-5 shadow-card"
          >
            <div className="flex items-center justify-between">
              <p className="text-sm text-muted-foreground">{item.label}</p>
              <span className="flex size-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <Icon className="size-4" aria-hidden />
              </span>
            </div>
            <p className="mt-3 text-3xl font-semibold tabular-nums tracking-tight">{item.value}</p>

            {item.progress != null && (
              <div
                className="mt-3 h-1.5 overflow-hidden rounded-full bg-muted"
                role="progressbar"
                aria-valuenow={item.progress}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label={item.label}
              >
                <div className={cn("h-full rounded-full", barColor)} style={{ width: `${Math.min(100, item.progress)}%` }} />
              </div>
            )}

            <p className="mt-2 text-xs text-muted-foreground">{item.hint}</p>
          </motion.div>
        );
      })}
    </motion.div>
  );
}
