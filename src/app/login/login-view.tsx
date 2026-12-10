"use client";

import { useState, type FormEvent } from "react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import { motion, useReducedMotion } from "framer-motion";
import { AlertCircle, Eye, EyeOff, GraduationCap, Loader2, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const DEMO_ACCOUNTS = [
  { role: "Super Admin", email: "super@admin.com" },
  { role: "Admin école A", email: "admin.a@ecolea.com" },
  { role: "Admin école B", email: "admin.b@ecoleb.com" },
  { role: "Enseignant A", email: "prof.a@ecolea.com" },
  { role: "Parent A", email: "parent.a@ecolea.com" },
  { role: "Élève A", email: "eleve.a@ecolea.com" },
];

function SchoolPanel({ label, delay }: { label: string; delay: number }) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      initial={reduce ? false : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay }}
      className="w-full max-w-[200px] rounded-2xl bg-white/10 p-4 ring-1 ring-white/20"
    >
      <div className="flex items-center justify-between">
        <span className="text-sm font-semibold text-white">{label}</span>
        <Lock className="size-4 text-white/70" aria-hidden />
      </div>
      <div className="mt-4 space-y-2" aria-hidden>
        <div className="h-2 w-full rounded-full bg-white/25" />
        <div className="h-2 w-4/5 rounded-full bg-white/20" />
        <div className="h-2 w-3/5 rounded-full bg-white/15" />
      </div>
    </motion.div>
  );
}

export function LoginView({ showDemo }: { showDemo: boolean }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [visible, setVisible] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!email.trim() || !password) {
      setError("Saisissez votre e-mail et votre mot de passe.");
      return;
    }
    setLoading(true);
    const res = await signIn("credentials", { email, password, redirect: false });
    setLoading(false);

    if (res?.error === "SCHOOL_SUSPENDED") {
      setError("L’accès de votre école est suspendu. Contactez l’administrateur de la plateforme.");
      return;
    }
    if (!res || res.error) {
      setError("E-mail ou mot de passe incorrect. Vérifiez vos identifiants et réessayez.");
      return;
    }
    router.push("/dashboard");
    router.refresh();
  }

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <main className="flex flex-col justify-center px-6 py-12 sm:px-12 lg:px-20">
        <div className="mx-auto w-full max-w-sm">
          <div className="mb-10 flex items-center gap-2.5">
            <span className="flex size-9 items-center justify-center rounded-xl bg-primary text-primary-foreground">
              <GraduationCap className="size-5" aria-hidden />
            </span>
            <span className="text-lg font-semibold tracking-tight">Scolaris</span>
          </div>

          <h1 className="text-2xl font-semibold tracking-tight">Connexion</h1>
          <p className="mt-1.5 text-sm text-muted-foreground">Accédez à l’espace de votre école.</p>

          <form onSubmit={onSubmit} noValidate className="mt-8 space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email">Adresse e-mail</Label>
              <Input id="email" type="email" autoComplete="email" placeholder="prenom.nom@ecole.com" value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Mot de passe</Label>
              <div className="relative">
                <Input id="password" type={visible ? "text" : "password"} autoComplete="current-password" className="pr-10" value={password} onChange={(e) => setPassword(e.target.value)} />
                <button
                  type="button"
                  onClick={() => setVisible((v) => !v)}
                  aria-label={visible ? "Masquer le mot de passe" : "Afficher le mot de passe"}
                  className="absolute inset-y-0 right-0 flex w-10 items-center justify-center rounded-r-xl text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {visible ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </div>
            </div>

            {error && (
              <div role="alert" className="flex items-start gap-2 rounded-xl bg-danger/10 px-3 py-2.5 text-sm text-danger-foreground">
                <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
                <span>{error}</span>
              </div>
            )}

            <Button type="submit" className="w-full" disabled={loading}>
              {loading && <Loader2 className="animate-spin" aria-hidden />}
              Se connecter
            </Button>
          </form>

          {showDemo && (
            <section className="mt-10" aria-labelledby="demo-title">
              <h2 id="demo-title" className="text-sm font-medium">Comptes de démonstration</h2>
              <p className="mt-1 text-xs text-muted-foreground">Cliquez sur un compte pour remplir le formulaire (mot de passe : demo1234).</p>
              <ul className="mt-3 grid grid-cols-2 gap-2">
                {DEMO_ACCOUNTS.map((a) => (
                  <li key={a.email}>
                    <button
                      type="button"
                      onClick={() => { setEmail(a.email); setPassword("demo1234"); setError(null); }}
                      className="w-full rounded-xl border bg-card px-3 py-2 text-left transition-colors hover:border-primary/40 hover:bg-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <span className="block text-[13px] font-medium">{a.role}</span>
                      <span className="block truncate text-xs text-muted-foreground">{a.email}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </main>

      {/* Panneau d'isolation : le message produit, en image */}
      <aside className="relative hidden flex-col justify-between bg-primary p-12 text-white lg:flex" aria-hidden>
        <p className="max-w-sm text-2xl font-semibold leading-snug tracking-tight">
          Chaque école garde ses données. Personne d’autre n’y accède.
        </p>

        <div className="flex items-center justify-center gap-0">
          <SchoolPanel label="École A" delay={0.1} />
          <div className="mx-5 flex h-28 flex-col items-center justify-center">
            <div className="h-full border-l border-dashed border-white/40" />
          </div>
          <SchoolPanel label="École B" delay={0.25} />
        </div>

        <p className="max-w-sm text-sm text-white/75">
          Élèves, notes, absences et paiements restent cloisonnés par école, même en modifiant une adresse à la main.
        </p>
      </aside>
    </div>
  );
}
