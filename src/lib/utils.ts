import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Identité visuelle de l'application.
 * Modifie ces valeurs (et les couleurs de marque dans `globals.css`) pour personnaliser le logo et le nom.
 */
export const APP = {
  name: "Scolaris",
  tagline: "Gestion scolaire",
  /** Couleur de marque pleine (logo, avatar) — iris. */
  gradient: "from-[#5B5BD6] to-[#4F46E5]",
};

/** Salutation adaptée à l'heure de la journée. */
export function greeting(date: Date = new Date()) {
  const h = date.getHours();
  if (h < 6) return "Bonne nuit";
  if (h < 12) return "Bonjour";
  if (h < 18) return "Bon après-midi";
  return "Bonsoir";
}

export function formatTND(value: number) {
  return `${new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 }).format(Math.round(value))} TND`;
}

export function initials(name: string) {
  return name.split(" ").filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase()).join("");
}

export const ROLE_LABELS: Record<string, string> = {
  SUPER_ADMIN: "Super Admin",
  ADMIN: "Admin d’école",
  TEACHER: "Enseignant",
  PARENT: "Parent",
  STUDENT: "Élève",
};

export const PLAN_LABELS: Record<string, string> = {
  basic: "Basique",
  standard: "Standard",
  premium: "Premium",
};

export const STATUS_LABELS: Record<string, string> = {
  trial: "Essai",
  active: "Active",
  suspended: "Suspendue",
  archived: "Archivée",
};
