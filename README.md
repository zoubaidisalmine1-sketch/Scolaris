# Scolaris — Gestion scolaire SaaS multi-écoles (Bloc 1)

Next.js 14 (App Router) · TypeScript · Prisma + SQLite · NextAuth · Tailwind · shadcn/ui · Recharts · Framer Motion · Lucide.

## Installation

```bash
npm install
npx prisma db push      # crée prisma/dev.db
npx prisma db seed      # données de démonstration
npm run dev             # http://localhost:3000
```

Réinitialiser les données : `npm run db:reset`.
Avant toute mise en ligne, remplacer `NEXTAUTH_SECRET` (`openssl rand -base64 32`).

## Comptes de démonstration (mot de passe : `demo1234`)

| Rôle | E-mail |
| --- | --- |
| Super Admin | super@admin.com |
| Admin école A | admin.a@ecolea.com |
| Enseignant A | prof.a@ecolea.com |
| Parent A | parent.a@ecolea.com |
| Élève A | eleve.a@ecolea.com |
| Admin école B (tests d'isolation) | admin.b@ecoleb.com |

École A : 5 classes, 30 élèves, 2 enseignants, 15 parents. École B : 2 classes, 6 élèves.

## Isolation entre écoles

- Chaque table métier porte `schoolId`.
- `schoolId` vient du jeton de session signé (`src/lib/auth.ts`), jamais de l'URL.
- `src/lib/scoped-db.ts` applique le filtre `schoolId` à un seul endroit (extension Prisma) : toute page métier utilise `scopedDb(session.schoolId)`.
- Le Super Admin n'a pas de `schoolId` et ne voit que des statistiques de plateforme.

## Structure

```
prisma/            schema.prisma, seed.ts
src/lib/           auth, session, scoped-db, nav, utils
src/components/    ui (shadcn), layout (sidebar + header), dashboard (KPI, graphiques)
src/app/login      connexion
src/app/(app)/     pages protégées (dashboard…)
```

Note : le modèle « Class » du cahier des charges s'appelle `SchoolClass` dans Prisma (« class » est un mot réservé), la table SQL reste `Class`.
