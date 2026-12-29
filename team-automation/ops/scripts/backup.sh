#!/usr/bin/env bash
# ==============================================================================
# KAKAO NEXUS — Backup PostgreSQL 18 + TimescaleDB (custom format -Fc)
# Uso: ./team-automation/ops/scripts/backup.sh [directorio_destino]
# ==============================================================================
set -euo pipefail

CONTAINER="${POSTGRES_CONTAINER:-kakao-postgres}"
DB_NAME="${POSTGRES_DB:-kakao_nexus}"
DB_USER="${POSTGRES_USER:-kakao_app}"
BACKUP_DIR="${1:-./backups}"
TIMESTAMP="$(date +%Y%m%d_%H%M%S)"
BACKUP_FILE="${BACKUP_DIR}/kakao_nexus_${TIMESTAMP}.dump"

mkdir -p "${BACKUP_DIR}"

echo "[backup] Generando respaldo de '${DB_NAME}' desde '${CONTAINER}'..."
docker exec "${CONTAINER}" pg_dump -U "${DB_USER}" -d "${DB_NAME}" -Fc --no-owner --no-privileges > "${BACKUP_FILE}"

if [[ ! -s "${BACKUP_FILE}" ]]; then
  echo "[backup] ERROR: El archivo generado esta vacio: ${BACKUP_FILE}" >&2
  exit 1
fi

SIZE_BYTES="$(wc -c < "${BACKUP_FILE}")"
echo "[backup] OK: ${BACKUP_FILE} (${SIZE_BYTES} bytes)"
