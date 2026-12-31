"""Analitica diagnostica: correlacion puerta abierta vs picos termicos y merma (DOC-03 §5.3).

Lee `data/synthetic_vault_climate_door.csv` y exporta `data/diagnostic_correlations.json`.
Si `ML_PERSIST_TO_DB=true` y `DATABASE_URL` esta definida, persiste los resultados en
`analytics.diagnostic_correlations` (reemplazo idempotente de las ultimas filas).
"""

from __future__ import annotations

import json
import os
import sys
import uuid
from datetime import datetime, timezone
from pathlib import Path

from dotenv import load_dotenv
import pandas as pd

BASE_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = BASE_DIR / "data"


def safe_corr(a: pd.Series, b: pd.Series) -> float | None:
    if len(a) < 3 or a.std() == 0 or b.std() == 0:
        return None
    val = float(a.corr(b))
    return None if pd.isna(val) else round(val, 4)


def compute_correlations(df: pd.DataFrame) -> list[dict]:
    results: list[dict] = []
    now_iso = datetime.now(timezone.utc).isoformat()
    for (site_id, warehouse_id), grp in df.groupby(["site_id", "warehouse_id"]):
        results.append(
            {
                "run_id": str(uuid.uuid4()),
                "site_id": site_id,
                "warehouse_id": warehouse_id,
                "sample_size": int(len(grp)),
                "corr_door_vs_temp": safe_corr(grp["door_open_total_seconds"], grp["temp_avg_c"]),
                "corr_door_vs_excursion": safe_corr(grp["door_open_total_seconds"], grp["excursion_count"]),
                "corr_excursion_vs_shrinkage": safe_corr(grp["excursion_count"], grp["shrinkage_kg"]),
                "computed_at": now_iso,
            }
        )
    return results


def persist_to_postgres(database_url: str, results: list[dict]) -> None:
    import psycopg

    with psycopg.connect(database_url, autocommit=False) as conn:
        with conn.cursor() as cur:
            for row in results:
                cur.execute(
                    "DELETE FROM analytics.diagnostic_correlations WHERE site_id = %s AND warehouse_id = %s",
                    (row["site_id"], row["warehouse_id"]),
                )
                cur.execute(
                    """
                    INSERT INTO analytics.diagnostic_correlations (
                      run_id, site_id, warehouse_id, sample_size,
                      corr_door_vs_temp, corr_door_vs_excursion,
                      corr_excursion_vs_shrinkage, computed_at
                    ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s)
                    """,
                    (
                        row["run_id"],
                        row["site_id"],
                        row["warehouse_id"],
                        row["sample_size"],
                        row["corr_door_vs_temp"],
                        row["corr_door_vs_excursion"],
                        row["corr_excursion_vs_shrinkage"],
                        row["computed_at"],
                    ),
                )
        conn.commit()


def main() -> int:
    load_dotenv(BASE_DIR / ".env")
    path = DATA_DIR / "synthetic_vault_climate_door.csv"
    if not path.exists():
        print(f"ERROR: No existe {path}. Ejecute primero ml/generate_synthetic_data.py", file=sys.stderr)
        return 1

    df = pd.read_csv(path)
    results = compute_correlations(df)
    out_path = DATA_DIR / "diagnostic_correlations.json"
    out_path.write_text(json.dumps(results, indent=2, ensure_ascii=False), encoding="utf-8")
    print(json.dumps(results, indent=2, ensure_ascii=False))

    if os.getenv("ML_PERSIST_TO_DB", "false").lower() == "true":
        db_url = os.getenv("DATABASE_URL")
        if not db_url:
            print("ERROR: ML_PERSIST_TO_DB=true requiere DATABASE_URL.", file=sys.stderr)
            return 1
        persist_to_postgres(db_url, results)
        print(f"[diagnostic] Persistidas {len(results)} filas en analytics.diagnostic_correlations")

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
