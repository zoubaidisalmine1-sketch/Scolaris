"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import { Bell, Building2, GraduationCap, LogOut, Menu, X } from "lucide-react";
import { navFor } from "@/lib/nav";
import { cn, initials, ROLE_LABELS } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

type ShellUser = { name: string; role: string; schoolName: string | null };

function Brand() {
  return (
    <div className="flex h-16 items-center gap-2.5 px-5">
      <span className="flex size-8 items-center justify-center rounded-xl bg-primary text-primary-foreground">
        <GraduationCap className="size-[18px]" aria-hidden />
      </span>
      <span className="text-[15px] font-semibold tracking-tight">Scolaris</span>
    </div>
  );
}

function SidebarNav({ role, onNavigate }: { role: string; onNavigate?: () => void }) {
  const pathname = usePathname();
  const groups = navFor(role);

  return (
    <nav aria-label="Navigation principale" className="flex-1 space-y-5 overflow-y-auto px-3 pb-6">
      {groups.map((group, gi) => (
        <div key={gi} className="space-y-0.5">
          {group.title && <p className="px-3 pb-1 text-xs font-medium text-muted-foreground">{group.title}</p>}
          {group.items.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href || pathname.startsWith(item.href + "/");
            const base = "flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium";
            if (!item.ready) {
              return (
                <span
                  key={item.href}
                  aria-disabled="true"
                  title="Disponible dans un prochain bloc"
                  className={cn(base, "cursor-not-allowed text-muted-foreground/60")}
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
                  "transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  active ? "bg-primary/10 text-primary" : "text-foreground/80 hover:bg-muted"
                )}
              >
                <Icon className="size-4" aria-hidden />
                {item.label}
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );
}

export function AppShell({ user, unread = 0, children }: { user: ShellUser; unread?: number; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  useEffect(() => setOpen(false), [pathname]);

  return (
    <div className="min-h-screen">
      {/* Sidebar desktop */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col border-r bg-card lg:flex">
        <Brand />
        <SidebarNav role={user.role} />
      </aside>

      {/* Tiroir mobile */}
      <div className={cn("fixed inset-0 z-50 lg:hidden", open ? "visible" : "invisible")} aria-hidden={!open}>
        <div
          className={cn("absolute inset-0 bg-foreground/30 transition-opacity motion-reduce:transition-none", open ? "opacity-100" : "opacity-0")}
          onClick={() => setOpen(false)}
        />
        <aside
          className={cn(
            "absolute inset-y-0 left-0 flex w-72 flex-col bg-card shadow-xl transition-transform motion-reduce:transition-none",
            open ? "translate-x-0" : "-translate-x-full"
          )}
        >
          <div className="flex items-center justify-between pr-3">
            <Brand />
            <Button variant="ghost" size="icon" onClick={() => setOpen(false)} aria-label="Fermer le menu">
              <X />
            </Button>
          </div>
          <SidebarNav role={user.role} onNavigate={() => setOpen(false)} />
        </aside>
      </div>

      <div className="lg:pl-64">
        <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b bg-background/85 px-4 backdrop-blur lg:px-8">
          <Button variant="ghost" size="icon" className="lg:hidden" onClick={() => setOpen(true)} aria-label="Ouvrir le menu">
            <Menu />
          </Button>

          <div className="flex min-w-0 items-center gap-2 text-sm">
            <Building2 className="size-4 shrink-0 text-muted-foreground" aria-hidden />
            <span className="truncate font-medium">{user.schoolName ?? "Plateforme Scolaris"}</span>
          </div>

          <div className="ml-auto flex items-center gap-3">
            {user.role !== "SUPER_ADMIN" && (
              <Link
                href="/notifications"
                className="relative flex size-9 items-center justify-center rounded-xl border border-input bg-card hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                aria-label={unread > 0 ? `Notifications : ${unread} non lue${unread > 1 ? "s" : ""}` : "Notifications"}
                title="Notifications"
              >
                <Bell className="size-4" aria-hidden />
                {unread > 0 && (
                  <span className="absolute -right-1 -top-1 flex min-w-4 items-center justify-center rounded-full bg-danger px-1 text-[10px] font-semibold leading-4 text-white">
                    {unread > 9 ? "9+" : unread}
                  </span>
                )}
              </Link>
            )}
            <div className="hidden text-right sm:block">
              <p className="text-sm font-medium leading-tight">{user.name}</p>
              <Badge variant="primary" className="mt-0.5">{ROLE_LABELS[user.role] ?? user.role}</Badge>
            </div>
            <span
              className="flex size-9 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary"
              aria-hidden
            >
              {initials(user.name)}
            </span>
            <Button variant="outline" size="icon" onClick={() => signOut({ callbackUrl: "/login" })} aria-label="Se déconnecter" title="Se déconnecter">
              <LogOut />
            </Button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl px-4 py-8 lg:px-8">{children}</main>
      </div>
    </div>
  );
}
