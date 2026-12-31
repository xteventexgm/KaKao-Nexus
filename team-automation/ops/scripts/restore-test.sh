#!/usr/bin/env bash
# ==============================================================================
# KAKAO NEXUS — Prueba automatizada de restauracion (restore-test.sh)
# Restaura un dump en una base temporal, valida esquemas y conteo de filas
# clave (si existen) y elimina la base temporal al finalizar.
#
# Uso: ./team-automation/ops/scripts/restore-test.sh ./backups/archivo.dump
# ==============================================================================
set -euo pipefail

if [[ $# -lt 1 ]]; then
  echo "Uso: $0 <ruta_al_archivo.dump>" >&2
  exit 1
fi

BACKUP_FILE="$1"
if [[ ! -s "${BACKUP_FILE}" ]]; then
  echo "[restore-test] ERROR: No existe o esta vacio: ${BACKUP_FILE}" >&2
  exit 1
fi

CONTAINER="${POSTGRES_CONTAINER:-kakao-postgres}"
DB_USER="${POSTGRES_USER:-kakao_app}"
SRC_DB="${POSTGRES_DB:-kakao_nexus}"
TEMP_DB="kakao_restore_check_$(date +%s)"

cleanup() {
  echo "[restore-test] Limpiando base temporal '${TEMP_DB}'..."
  docker exec "${CONTAINER}" psql -U "${DB_USER}" -d postgres -v ON_ERROR_STOP=1 -c "DROP DATABASE IF EXISTS ${TEMP_DB};" >/dev/null 2>&1 || true
}
trap cleanup EXIT

echo "[restore-test] Creando base temporal '${TEMP_DB}'..."
docker exec "${CONTAINER}" psql -U "${DB_USER}" -d postgres -v ON_ERROR_STOP=1 -c "CREATE DATABASE ${TEMP_DB};" >/dev/null

echo "[restore-test] Restaurando '${BACKUP_FILE}'..."
docker exec -i "${CONTAINER}" pg_restore -U "${DB_USER}" -d "${TEMP_DB}" --no-owner --no-privileges < "${BACKUP_FILE}"

echo "[restore-test] Verificando esquemas (public, iot, analytics)..."
docker exec "${CONTAINER}" psql -U "${DB_USER}" -d "${TEMP_DB}" -c "
SELECT schema_name
FROM information_schema.schemata
WHERE schema_name IN ('public', 'iot', 'analytics')
ORDER BY schema_name;
"

echo "[restore-test] Comparando conteos de tablas clave (si ya fueron creadas)..."
for tbl in "public.sales_orders" "public.batches" "iot.telemetry_climate" "analytics.demand_forecast_14d" "analytics.diagnostic_correlations"; do
  EXISTS_SRC="$(docker exec "${CONTAINER}" psql -U "${DB_USER}" -d "${SRC_DB}" -tAc "SELECT to_regclass('${tbl}') IS NOT NULL;")"
  if [[ "${EXISTS_SRC}" == "t" ]]; then
    CNT_SRC="$(docker exec "${CONTAINER}" psql -U "${DB_USER}" -d "${SRC_DB}" -tAc "SELECT count(*) FROM ${tbl};")"
    CNT_TMP="$(docker exec "${CONTAINER}" psql -U "${DB_USER}" -d "${TEMP_DB}" -tAc "SELECT count(*) FROM ${tbl};")"
    echo "  - ${tbl}: origen=${CNT_SRC} | restaurada=${CNT_TMP}"
    if [[ "${CNT_SRC}" != "${CNT_TMP}" ]]; then
      echo "[restore-test] ERROR: Descuadre de filas en ${tbl}" >&2
      exit 1
    fi
  else
    echo "  - ${tbl}: aun no creada (se omite hasta migracion/ingesta)"
  fi
done

echo "[restore-test] OK: Restauracion verificada sin errores."
