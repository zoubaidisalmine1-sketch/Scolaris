import {
  LayoutDashboard, Users, Presentation, UsersRound, School, BookOpen, CalendarCheck,
  ClipboardList, NotebookPen, CalendarDays, Wallet, Megaphone, FileText, Settings,
  Building2, FileCheck2, UserPlus, Clock, Gavel, CalendarClock, type LucideIcon,
} from "lucide-react";

export type NavItem = { label: string; href: string; icon: LucideIcon; ready: boolean };
export type NavGroup = { title?: string; items: NavItem[] };

const dash: NavItem = { label: "Tableau de bord", href: "/dashboard", icon: LayoutDashboard, ready: true };
const soon = (label: string, href: string, icon: LucideIcon): NavItem => ({ label, href, icon, ready: false });
const ready = (label: string, href: string, icon: LucideIcon): NavItem => ({ label, href, icon, ready: true });

export function navFor(role: string): NavGroup[] {
  switch (role) {
    case "SUPER_ADMIN":
      return [{ items: [dash, soon("Écoles", "/ecoles", Building2), soon("Paramètres", "/parametres", Settings)] }];
    case "ADMIN":
      return [
        { items: [dash] },
        {
          title: "Scolarité",
          items: [
            ready("Élèves", "/eleves", Users),
            ready("Enseignants", "/enseignants", Presentation),
            soon("Parents", "/parents", UsersRound),
            ready("Classes", "/classes", School),
            ready("Matières", "/matieres", BookOpen),
            ready("Inscriptions", "/inscriptions", UserPlus),
          ],
        },
        {
          title: "Suivi (lecture seule)",
          items: [
            ready("Absences", "/absences", CalendarCheck),
            ready("Retards", "/retards", Clock),
            ready("Sanctions", "/sanctions", Gavel),
            ready("Notes", "/notes", ClipboardList),
            ready("Contrôles", "/controles", FileCheck2),
            ready("Devoirs", "/devoirs", NotebookPen),
            ready("Bulletins", "/bulletins", FileText),
          ],
        },
        {
          title: "Gestion",
          items: [
            ready("Calendrier", "/calendrier", CalendarDays), ready("Emploi du temps", "/emploi-du-temps", CalendarClock),
            ready("Paiements", "/paiements", Wallet),
            ready("Annonces", "/annonces", Megaphone),
            soon("Paramètres", "/parametres", Settings),
          ],
        },
      ];
    case "TEACHER":
      return [
        { items: [dash] },
        {
          title: "Mes classes",
          items: [
            ready("Élèves", "/eleves", Users),
            ready("Absences", "/absences", CalendarCheck),
            ready("Retards", "/retards", Clock),
            ready("Sanctions", "/sanctions", Gavel),
            ready("Notes", "/notes", ClipboardList),
            ready("Contrôles", "/controles", FileCheck2),
            ready("Devoirs", "/devoirs", NotebookPen),
          ],
        },
        { items: [ready("Calendrier", "/calendrier", CalendarDays), ready("Emploi du temps", "/emploi-du-temps", CalendarClock), ready("Annonces", "/annonces", Megaphone)] },
      ];
    case "PARENT":
      return [
        { items: [dash] },
        {
          title: "Mes enfants",
          items: [
            ready("Mes enfants", "/eleves", Users),
            ready("Notes", "/notes", ClipboardList),
            ready("Contrôles", "/controles", FileCheck2),
            ready("Bulletins", "/bulletins", FileText),
            ready("Absences", "/absences", CalendarCheck),
            ready("Retards", "/retards", Clock),
            ready("Sanctions", "/sanctions", Gavel),
            ready("Devoirs", "/devoirs", NotebookPen),
            ready("Paiements", "/paiements", Wallet),
          ],
        },
        { items: [ready("Calendrier", "/calendrier", CalendarDays), ready("Emploi du temps", "/emploi-du-temps", CalendarClock), ready("Annonces", "/annonces", Megaphone)] },
      ];
    default:
      return [
        { items: [dash] },
        {
          title: "Mon dossier",
          items: [
            ready("Mon profil", "/eleves", Users),
            ready("Bulletins", "/bulletins", FileText),
            ready("Notes", "/notes", ClipboardList),
            ready("Contrôles", "/controles", FileCheck2),
            ready("Devoirs", "/devoirs", NotebookPen),
            ready("Absences", "/absences", CalendarCheck),
            ready("Retards", "/retards", Clock),
            ready("Sanctions", "/sanctions", Gavel),
          ],
        },
        { items: [ready("Calendrier", "/calendrier", CalendarDays), ready("Emploi du temps", "/emploi-du-temps", CalendarClock), ready("Annonces", "/annonces", Megaphone)] },
      ];
  }
}
