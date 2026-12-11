"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import { motion, useReducedMotion } from "framer-motion";
import { Bell, Building2, ChevronRight, GraduationCap, LogOut, Mail, Menu, X } from "lucide-react";
import { navFor } from "@/lib/nav";
import { APP, cn, initials, ROLE_LABELS } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { AuroraBackground } from "@/components/layout/aurora-background";

type ShellUser = { name: string; role: string; schoolName: string | null };

function Brand() {
  return (
    <div className="flex h-16 items-center gap-2.5 px-5">
      <span className={cn("flex size-9 items-center justify-center rounded-xl bg-gradient-to-br text-white shadow-sm", APP.gradient)}>
        <GraduationCap className="size-[18px]" aria-hidden />
      </span>
      <span className="flex flex-col leading-none">
        <span className="font-display text-[16px] font-bold tracking-tight text-ink-foreground">{APP.name}</span>
        <span className="mt-0.5 text-[10px] font-medium uppercase tracking-[0.14em] text-ink-muted">{APP.tagline}</span>
      </span>
    </div>
  );
}

function SidebarNav({ role, onNavigate, activeId = "sidebar-active" }: { role: string; onNavigate?: () => void; activeId?: string }) {
  const pathname = usePathname();
  const groups = navFor(role);

  return (
    <nav aria-label="Navigation principale" className="flex-1 space-y-5 overflow-y-auto px-3 pb-6">
      {groups.map((group, gi) => (
        <div key={gi} className="animate-fade-in-up space-y-0.5" style={{ animationDelay: `${gi * 60}ms` }}>
          {group.title && (
            <p className="px-3 pb-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-muted/70">{group.title}</p>
          )}
          {group.items.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href || pathname.startsWith(item.href + "/");
            const base = "relative flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-colors duration-200";
            if (!item.ready) {
              return (
                <span
                  key={item.href}
                  aria-disabled="true"
                  title="Disponible dans un prochain bloc"
                  className={cn(base, "cursor-not-allowed text-ink-muted/40")}
                >
                  <Icon className="size-4" aria-hidden />
                  {item.label}
                </span>
              );
            }
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onNavigate}
                aria-current={active ? "page" : undefined}
                className={cn(
                  base,
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60",
                  active ? "text-white" : "text-ink-foreground/70 hover:bg-white/[0.06] hover:text-white"
                )}
              >
                {active && (
                  <motion.span
                    layoutId={activeId}
                    className="absolute inset-0 -z-10 rounded-xl bg-white/[0.09] ring-1 ring-inset ring-white/10"
                    transition={{ type: "spring", stiffness: 380, damping: 32 }}
                  />
                )}
                {active && <span className="absolute left-0 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-r-full bg-primary" aria-hidden />}
                <Icon className={cn("size-4", active ? "text-white" : "text-ink-muted")} aria-hidden />
                {item.label}
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );
}

export function AppShell({
  user,
  unread = 0,
  unreadMessages = 0,
  children,
}: {
  user: ShellUser;
  unread?: number;
  unreadMessages?: number;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(unread);
  const [unreadMessagesCount, setUnreadMessagesCount] = useState(unreadMessages);
  const pathname = usePathname();
  const reduceMotion = useReducedMotion();
  const currentItem = navFor(user.role)
    .flatMap((group) => group.items)
    .find((item) => pathname === item.href || pathname.startsWith(item.href + "/"));
  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => setUnreadCount(unread), [unread]);
  useEffect(() => setUnreadMessagesCount(unreadMessages), [unreadMessages]);
  useEffect(() => {
    if (user.role === "SUPER_ADMIN") return;
    let active = true;
    const refreshUnread = async () => {
      try {
        const response = await fetch("/api/notifications/unread", { cache: "no-store" });
        if (!active || !response.ok) return;
        const data = await response.json() as { unread: number; unreadMessages: number };
        setUnreadCount(data.unread);
        setUnreadMessagesCount(data.unreadMessages);
      } catch {
        // La navigation serveur reste la source principale du badge.
      }
    };
    void refreshUnread();
    const timer = window.setInterval(refreshUnread, 30000);
    const onVisible = () => {
      if (document.visibilityState === "visible") void refreshUnread();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      active = false;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [user.role]);

  const iconBtn =
    "relative flex size-9 items-center justify-center rounded-xl border border-border bg-card text-foreground/70 transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

  return (
    <div className="min-h-screen">
      <AuroraBackground />
      {/* Sidebar desktop — surface encre */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col border-r border-ink-border bg-ink lg:flex">
        <Brand />
        <div className="mx-3 mb-3 h-px bg-white/[0.06]" />
        <SidebarNav role={user.role} activeId="sidebar-active-desktop" />
        <div className="mx-4 mb-4 rounded-xl border border-white/[0.06] bg-white/[0.03] p-3">
          <p className="text-[11px] font-medium text-ink-muted">Année scolaire</p>
          <p className="font-display text-sm font-semibold text-ink-foreground">2026 – 2027</p>
        </div>
      </aside>

      {/* Tiroir mobile */}
      <div className={cn("fixed inset-0 z-50 lg:hidden", open ? "visible" : "invisible")} aria-hidden={!open}>
        <div
          className={cn("absolute inset-0 bg-ink/60 backdrop-blur-sm transition-opacity motion-reduce:transition-none", open ? "opacity-100" : "opacity-0")}
          onClick={() => setOpen(false)}
        />
        <aside
          className={cn(
            "absolute inset-y-0 left-0 flex w-72 flex-col bg-ink shadow-2xl transition-transform motion-reduce:transition-none",
            open ? "translate-x-0" : "-translate-x-full"
          )}
        >
          <div className="flex items-center justify-between pr-3">
            <Brand />
            <Button variant="ghost" size="icon" onClick={() => setOpen(false)} aria-label="Fermer le menu" className="text-ink-foreground hover:bg-white/10 hover:text-white">
              <X />
            </Button>
          </div>
          <SidebarNav role={user.role} activeId="sidebar-active-mobile" onNavigate={() => setOpen(false)} />
        </aside>
      </div>

      <div className="lg:pl-64">
        <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b bg-background/80 px-4 backdrop-blur-xl lg:px-8">
          <Button variant="ghost" size="icon" className="lg:hidden" onClick={() => setOpen(true)} aria-label="Ouvrir le menu">
            <Menu />
          </Button>

          <div className="flex min-w-0 items-center gap-2 text-sm">
            <Building2 className="size-4 shrink-0 text-muted-foreground" aria-hidden />
            <span className="truncate font-medium text-muted-foreground">{user.schoolName ?? APP.name}</span>
            {currentItem && (
              <>
                <ChevronRight className="size-4 shrink-0 text-muted-foreground/50" aria-hidden />
                <span className="truncate font-semibold text-foreground">{currentItem.label}</span>
              </>
            )}
          </div>

          <div className="ml-auto flex items-center gap-3">
            {["ADMIN", "TEACHER", "STUDENT"].includes(user.role) && (
              <Link
                href="/messagerie"
                className={iconBtn}
                aria-label={unreadMessagesCount > 0 ? `Messagerie : ${unreadMessagesCount} message${unreadMessagesCount > 1 ? "s" : ""} non lu${unreadMessagesCount > 1 ? "s" : ""}` : "Messagerie"}
                title="Messagerie"
              >
                <Mail className="size-4" aria-hidden />
                {unreadMessagesCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex min-w-4 items-center justify-center rounded-full bg-accent px-1 text-[10px] font-semibold leading-4 text-white">
                    {unreadMessagesCount > 9 ? "9+" : unreadMessagesCount}
                  </span>
                )}
              </Link>
            )}
            {user.role !== "SUPER_ADMIN" && (
              <Link
                href="/notifications"
                className={iconBtn}
                aria-label={unreadCount > 0 ? `Notifications : ${unreadCount} non lue${unreadCount > 1 ? "s" : ""}` : "Notifications"}
                title="Notifications"
              >
                <Bell className="size-4" aria-hidden />
                {unreadCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex min-w-4 items-center justify-center rounded-full bg-accent px-1 text-[10px] font-semibold leading-4 text-white">
                    {unreadCount > 9 ? "9+" : unreadCount}
                  </span>
                )}
              </Link>
            )}
            <div className="hidden text-right sm:block">
              <p className="text-sm font-medium leading-tight">{user.name}</p>
              <Badge variant="primary" className="mt-0.5">{ROLE_LABELS[user.role] ?? user.role}</Badge>
            </div>
            <span
              className={cn("flex size-9 items-center justify-center rounded-full bg-gradient-to-br text-xs font-bold text-white shadow-sm", APP.gradient)}
              aria-hidden
            >
              {initials(user.name)}
            </span>
            <Button variant="outline" size="icon" onClick={() => signOut({ callbackUrl: "/login" })} aria-label="Se déconnecter" title="Se déconnecter">
              <LogOut />
            </Button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl px-4 py-8 lg:px-8">
          <motion.div
            key={pathname}
            initial={reduceMotion ? false : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.28, ease: "easeOut" }}
          >
            {children}
          </motion.div>
        </main>
      </div>
    </div>
  );
}
