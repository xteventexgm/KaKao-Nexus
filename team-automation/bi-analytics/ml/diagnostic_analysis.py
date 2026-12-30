"""Analitica diagnostica: correlacion puerta abierta vs picos termicos y merma (DOC-03 §5.3).

Lee `data/synthetic_vault_climate_door.csv` (o `analytics.fact_iot_hourly` en modo DB)
y exporta `data/diagnostic_correlations.json` + persistencia opcional en
`analytics.diagnostic_correlations`.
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
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
