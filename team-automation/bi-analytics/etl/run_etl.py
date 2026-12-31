"""KAKAO NEXUS — Orquestador ETL/ELT idempotente hacia `analytics.*`.

Reglas de aislamiento:
  * Solo ejecuta SELECT sobre `public.*` e `iot.*`.
  * Escribe unicamente en el esquema `analytics.*`.
  * Si `iot.telemetry_climate` aun no existe o esta vacia, completa sin abortar
    y lo registra en `analytics.etl_runs`.
"""

from __future__ import annotations

import json
import os
import sys
import uuid
from datetime import datetime, timezone
from pathlib import Path

from dotenv import load_dotenv
import psycopg

BASE_DIR = Path(__file__).resolve().parent.parent
SQL_DIR = BASE_DIR / "sql"

SQL_SCRIPTS = [
    SQL_DIR / "01_init_analytics_star_schema.sql",
    SQL_DIR / "02_etl_refresh.sql",
    SQL_DIR / "03_kpi_and_drilldown_views.sql",
]

COUNT_TABLES = [
    "dim_date",
    "dim_site",
    "dim_product",
    "dim_customer",
    "fact_sales",
    "fact_inventory_movements",
    "fact_inventory_snapshot",
    "fact_procurement_otif",
    "fact_crm_opportunities",
    "fact_biometric_events",
    "fact_iot_hourly",
]


def run_etl(database_url: str) -> dict:
    run_id = str(uuid.uuid4())
    started_at = datetime.now(timezone.utc)
    iot_tables_seen = False
    rows_loaded: dict[str, int] = {}

    with psycopg.connect(database_url, autocommit=False) as conn:
        with conn.cursor() as cur:
            # 1. Aplicar DDL estrella (idempotente)
            cur.execute(SQL_SCRIPTS[0].read_text(encoding="utf-8"))
            cur.execute(
                """
                INSERT INTO analytics.etl_runs (run_id, started_at, status, iot_tables_seen)
                VALUES (%s, %s, 'RUNNING', FALSE)
                """,
                (run_id, started_at),
            )
            conn.commit()

        try:
            with conn.cursor() as cur:
                # 2. Verificar presencia de tablas IoT (Auto 1)
                cur.execute(
                    """
                    SELECT
                      to_regclass('iot.telemetry_climate') IS NOT NULL
                      OR to_regclass('iot.telemetry_door_stock') IS NOT NULL
                      OR to_regclass('iot.biometric_events') IS NOT NULL
                    """
                )
                iot_tables_seen = bool(cur.fetchone()[0])

                # 3. Ejecutar carga ELT y refrescar vistas KPI/Drill-down
                cur.execute(SQL_SCRIPTS[1].read_text(encoding="utf-8"))
                cur.execute(SQL_SCRIPTS[2].read_text(encoding="utf-8"))

                # 4. Conteos verificables por tabla
                for tbl in COUNT_TABLES:
                    cur.execute(f"SELECT COUNT(*) FROM analytics.{tbl}")
                    rows_loaded[tbl] = int(cur.fetchone()[0])

                cur.execute(
                    """
                    UPDATE analytics.etl_runs
                    SET finished_at = %s,
                        status = 'SUCCESS',
                        iot_tables_seen = %s,
                        rows_loaded = %s::jsonb
                    WHERE run_id = %s
                    """,
                    (
                        datetime.now(timezone.utc),
                        iot_tables_seen,
                        json.dumps(rows_loaded),
                        run_id,
                    ),
                )
            conn.commit()
        except Exception as exc:
            conn.rollback()
            with conn.cursor() as cur:
                cur.execute(
                    """
                    UPDATE analytics.etl_runs
                    SET finished_at = %s,
                        status = 'FAILED',
                        iot_tables_seen = %s,
                        error_message = %s
                    WHERE run_id = %s
                    """,
                    (datetime.now(timezone.utc), iot_tables_seen, str(exc)[:500], run_id),
                )
            conn.commit()
            raise

    return {
        "run_id": run_id,
        "status": "SUCCESS",
        "iot_tables_seen": iot_tables_seen,
        "rows_loaded": rows_loaded,
    }


def main() -> int:
    load_dotenv(BASE_DIR / ".env")
    database_url = os.getenv("DATABASE_URL")
    if not database_url:
        print("ERROR: Defina DATABASE_URL en team-automation/bi-analytics/.env o entorno.", file=sys.stderr)
        return 1

    result = run_etl(database_url)
    print(json.dumps(result, indent=2, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
