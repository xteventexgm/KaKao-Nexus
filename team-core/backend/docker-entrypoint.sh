#!/bin/sh
set -e

echo "[backend] Aplicando migraciones Prisma (migrate deploy)..."
./node_modules/.bin/prisma migrate deploy

if [ "${RUN_SEED_ON_BOOT:-true}" = "true" ]; then
  echo "[backend] Ejecutando seed idempotente..."
  ./node_modules/.bin/tsx prisma/seed.ts
fi

echo "[backend] Iniciando API NestJS 11..."
exec node dist/main.js
