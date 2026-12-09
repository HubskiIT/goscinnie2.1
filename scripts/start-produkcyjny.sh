#!/bin/sh
set -eu

if [ "${POMIN_MIGRACJE:-0}" != "1" ]; then
  echo "[start] Uruchamianie migracji bazy danych..."
  ./node_modules/.bin/tsx scripts/migrate.ts up
  echo "[start] Aktualizacja słowników..."
  ./node_modules/.bin/tsx scripts/slowniki.ts
fi

echo "[start] Uruchamianie serwera Next.js na ${HOSTNAME:-0.0.0.0}:${PORT:-3000}..."
exec ./node_modules/.bin/next start -H "${HOSTNAME:-0.0.0.0}" -p "${PORT:-3000}"
