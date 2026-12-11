#!/usr/bin/env bash
# Démarrage Render pour l'environnement de démonstration gratuit.
# Les données sous /tmp ne sont pas persistantes et sont recréées au démarrage.
set -euo pipefail

DATA_DIR="${RENDER_DATA_DIR:-/tmp/scolaris}"
export STORAGE_DIR="${STORAGE_DIR:-$DATA_DIR/storage}"
export DATABASE_URL="${DATABASE_URL:-file:$DATA_DIR/dev.db}"
mkdir -p "$DATA_DIR" "$STORAGE_DIR"

# 1) Crée / met à jour la base SQLite selon le schéma Prisma.
npx prisma db push --skip-generate

# 2) Injecte les données de démonstration une seule fois par cycle de vie du stockage.
if [ ! -f "$DATA_DIR/.seeded" ]; then
  echo "Premier démarrage : injection des données de démonstration..."
  npm run db:seed
  touch "$DATA_DIR/.seeded"
fi

# 3) Démarre Next.js sur le port fourni par Render.
exec npx next start -p "${PORT:-3000}"
