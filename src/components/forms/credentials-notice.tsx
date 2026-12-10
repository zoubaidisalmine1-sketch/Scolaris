import Link from "next/link";
import { CheckCircle2, KeyRound } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export function CredentialsNotice({
  message, credentials, link, againHref, againLabel,
}: {
  message?: string;
  credentials: { email: string; password: string };
  link?: { href: string; label: string };
  againHref: string;
  againLabel: string;
}) {
  return (
    <Card>
      <CardContent className="space-y-5">
        <div className="flex items-start gap-3">
          <CheckCircle2 className="mt-0.5 size-5 text-success" aria-hidden />
          <div>
            <p className="font-medium">{message ?? "Compte créé."}</p>
            <p className="mt-1 text-sm text-muted-foreground">Communiquez ces identifiants à la personne concernée.</p>
          </div>
        </div>

        <div className="rounded-xl border bg-muted p-4">
          <p className="mb-3 flex items-center gap-2 text-sm font-medium">
            <KeyRound className="size-4" aria-hidden /> Identifiants de connexion
          </p>
          <dl className="grid gap-2 text-sm sm:grid-cols-[160px_1fr]">
            <dt className="text-muted-foreground">Adresse e-mail</dt>
            <dd className="break-all font-mono">{credentials.email}</dd>
            <dt className="text-muted-foreground">Mot de passe temporaire</dt>
            <dd className="font-mono">{credentials.password}</dd>
          </dl>
          <p className="mt-3 text-xs text-warning-foreground">
            Ce mot de passe n’est affiché qu’une seule fois. Notez-le maintenant.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {link && <Link href={link.href} className={buttonVariants()}>{link.label}</Link>}
          <Link href={againHref} className={buttonVariants({ variant: "outline" })}>{againLabel}</Link>
        </div>
      </CardContent>
    </Card>
  );
}
