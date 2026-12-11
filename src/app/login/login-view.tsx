"use client";

import { useState, type FormEvent } from "react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import { motion, useReducedMotion } from "framer-motion";
import { AlertCircle, Eye, EyeOff, GraduationCap, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AuroraBackground } from "@/components/layout/aurora-background";

const DEMO_ACCOUNTS = [
  { role: "Super Admin", email: "super@admin.com" },
  { role: "Admin école A", email: "admin.a@ecolea.com" },
  { role: "Admin école B", email: "admin.b@ecoleb.com" },
  { role: "Enseignant A", email: "prof.a@ecolea.com" },
  { role: "Parent A", email: "parent.a@ecolea.com" },
  { role: "Élève A", email: "eleve.a@ecolea.com" },
];

export function LoginView({ showDemo }: { showDemo: boolean }) {
  const router = useRouter();
  const reduceMotion = useReducedMotion();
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
  }

  return (
    <div className="relative grid min-h-screen bg-background lg:grid-cols-2">
      <AuroraBackground />
      <aside className="relative flex min-h-[330px] flex-col justify-between overflow-hidden bg-ink px-6 py-9 text-white sm:px-12 lg:min-h-screen lg:px-16 lg:py-14">
        <div className="pointer-events-none absolute -right-32 -top-32 size-96 rounded-full bg-primary/25 blur-3xl" aria-hidden />
        <div className="pointer-events-none absolute -bottom-40 -left-24 size-96 rounded-full bg-accent/15 blur-3xl" aria-hidden />
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.16]"
          style={{
            backgroundImage:
              "linear-gradient(to right, rgba(255,255,255,0.6) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.6) 1px, transparent 1px)",
            backgroundSize: "44px 44px",
            maskImage: "radial-gradient(circle at 70% 20%, #000, transparent 70%)",
            WebkitMaskImage: "radial-gradient(circle at 70% 20%, #000, transparent 70%)",
          }}
          aria-hidden
        />
        <div className="relative">
          <div className="mb-12 flex items-center gap-2.5 lg:mb-0">
            <span className="flex size-10 items-center justify-center rounded-xl bg-white/10 ring-1 ring-white/20">
              <GraduationCap className="size-6" aria-hidden />
            </span>
            <span className="font-display text-xl font-bold tracking-tight">Scolaris</span>
          </div>
          <h2 className="max-w-lg font-display text-3xl font-bold leading-tight tracking-tight sm:text-4xl lg:mt-24 lg:text-5xl">
            Toute votre école, réunie en un seul endroit.
          </h2>
          <p className="mt-4 max-w-md text-sm leading-6 text-white/70 sm:text-base">
            Les outils essentiels pour suivre la vie scolaire et rester connecté à votre établissement.
          </p>
        </div>
        <div className="relative my-8 grid grid-cols-3 gap-3 lg:my-10">
          {[
            { label: "Élèves", detail: "Suivi scolaire" },
            { label: "Enseignants", detail: "Cours & devoirs" },
            { label: "Parents", detail: "Informations clés" },
          ].map((item, index) => (
            <motion.div
              key={item.label}
              initial={reduceMotion ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: index * 0.1 }}
              className="rounded-2xl border border-white/10 bg-white/[0.04] p-3 backdrop-blur-sm sm:p-4"
            >
              <p className="text-xs font-semibold text-white/60 sm:text-sm">{item.label}</p>
              <p className="mt-2 font-display text-xs font-semibold sm:text-sm">{item.detail}</p>
            </motion.div>
          ))}
        </div>
        <p className="relative max-w-md text-xs leading-5 text-white/50 sm:text-sm">
          Une plateforme pensée pour simplifier la communication entre l’école, les élèves et les familles.
        </p>
      </aside>

      <main className="flex flex-col justify-center px-5 py-10 sm:px-12 lg:px-16">
        <div className="ring-iris relative mx-auto w-full max-w-md rounded-3xl border border-border bg-white p-6 sm:p-9">
          <div className="mb-8">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">Espace sécurisé</p>
            <h1 className="mt-2 font-display text-3xl font-bold tracking-tight">Connexion</h1>
            <p className="mt-2 text-sm text-muted-foreground">Accédez à l’espace de votre école.</p>
          </div>

          <form onSubmit={onSubmit} noValidate className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email" className="text-xs font-semibold">Adresse e-mail</Label>
              <Input id="email" type="email" autoComplete="email" placeholder="prenom.nom@ecole.com" value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password" className="text-xs font-semibold">Mot de passe</Label>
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
            <section className="mt-8 border-t pt-6" aria-labelledby="demo-title">
              <h2 id="demo-title" className="text-sm font-medium">Comptes de démonstration</h2>
              <p className="mt-1 text-xs text-muted-foreground">Cliquez sur un compte pour remplir le formulaire (mot de passe : demo1234).</p>
              <ul className="mt-3 grid grid-cols-2 gap-2">
                {DEMO_ACCOUNTS.map((a) => (
                  <li key={a.email}>
                    <button
                      type="button"
                      onClick={() => { setEmail(a.email); setPassword("demo1234"); setError(null); }}
                      className="w-full rounded-xl border bg-white px-3 py-2 text-left transition-colors hover:border-primary/40 hover:bg-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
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
    </div>
  );
}
