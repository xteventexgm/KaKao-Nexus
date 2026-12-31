"""Genera historico sintetico realista de 52 semanas (12 meses) para Aurea Kakao S.A.

Produce dos CSV reproducibles (semilla fija) dentro de `data/`:
  1. `synthetic_weekly_demand.csv` — demanda semanal por sede x SKU real de `seed.ts`
     (estacionalidad de cosecha ecuatoriana de cacao, picos navideños/pascua y ruido controlado).
  2. `synthetic_vault_climate_door.csv` — telemetria agregada diaria de boveda
     (duracion de puerta abierta, ingresos, temperatura media/max, excursiones y merma)
     para el analisis diagnostico de correlacion exigido por DOC-03 §5.3.
"""

from __future__ import annotations

import math
from datetime import date, timedelta
from pathlib import Path

import numpy as np
import pandas as pd

DATA_DIR = Path(__file__).resolve().parent.parent / "data"

# Sedes y SKUs reales alineados con team-core/backend/prisma/seed.ts
SITES = {
    "SEDE-MCH": {"demand_factor": 1.35, "base_temp": 20.1, "warehouse_id": "BOD-MCH-A"},
    "SEDE-GYE": {"demand_factor": 1.15, "base_temp": 20.4, "warehouse_id": "BOD-GYE-PT"},
    "SEDE-UIO": {"demand_factor": 0.80, "base_temp": 18.6, "warehouse_id": "BOD-UIO-BQ"},
}

SKUS = {
    "CAC-ARR-001": {"base_weekly_qty": 420.0, "unit": "KG", "min_stock": 100.0},
    "CAC-COB-070": {"base_weekly_qty": 160.0, "unit": "KG", "min_stock": 40.0},
    "CAC-NIB-001": {"base_weekly_qty": 110.0, "unit": "KG", "min_stock": 25.0},
    "CAC-BAR-075": {"base_weekly_qty": 280.0, "unit": "UND", "min_stock": 50.0},
}


def generate_weekly_demand(weeks: int = 52, seed: int = 42, end_date: date | None = None) -> pd.DataFrame:
    rng = np.random.default_rng(seed)
    end = end_date or date(2026, 12, 28)
    start = end - timedelta(weeks=weeks - 1)

    rows: list[dict] = []
    for w_idx in range(weeks):
        wk_date = start + timedelta(weeks=w_idx)
        iso_week = wk_date.isocalendar()[1]
        month = wk_date.month

        # Estacionalidad: cosecha principal (mar-jun y oct-dic) + pico chocolateria dic
        harvest_wave = 1.0 + 0.14 * math.sin(2.0 * math.pi * (iso_week - 10) / 52.0)
        holiday_boost = 1.22 if month == 12 else (1.10 if month in (2, 4, 5) else 1.0)
        trend = 1.0 + 0.0025 * w_idx  # crecimiento organico moderado

        for site_id, s_cfg in SITES.items():
            for sku, p_cfg in SKUS.items():
                # Chocolateria responde mas a festivos; grano a cosecha
                sku_season = holiday_boost if sku in ("CAC-BAR-075", "CAC-COB-070") else harvest_wave
                mean_qty = p_cfg["base_weekly_qty"] * s_cfg["demand_factor"] * trend * sku_season
                noise = rng.normal(0.0, mean_qty * 0.055)
                qty = max(10.0, round(mean_qty + noise, 2))
                promo_flag = int(month in (2, 12) and sku in ("CAC-BAR-075", "CAC-COB-070"))

                rows.append(
                    {
                        "week_start": wk_date.isoformat(),
                        "week_index": w_idx,
                        "month": month,
                        "iso_week": iso_week,
                        "site_id": site_id,
                        "sku": sku,
                        "unit": p_cfg["unit"],
                        "promo_flag": promo_flag,
                        "demand_qty": qty,
                    }
                )

    return pd.DataFrame(rows)


def generate_vault_climate_door(days: int = 180, seed: int = 42, end_date: date | None = None) -> pd.DataFrame:
    rng = np.random.default_rng(seed + 7)
    end = end_date or date(2026, 12, 28)
    start = end - timedelta(days=days - 1)

    rows: list[dict] = []
    for d_idx in range(days):
        cur_date = start + timedelta(days=d_idx)
        for site_id, s_cfg in SITES.items():
            door_entries = int(rng.poisson(14 if site_id == "SEDE-MCH" else 10))
            avg_open_sec = float(np.clip(rng.normal(78 + door_entries * 2.1, 20), 20, 260))
            door_open_total_sec = round(door_entries * avg_open_sec, 1)

            # Temperatura reacciona fisicamente al tiempo total de puerta abierta + ruido
            temp_avg = round(
                s_cfg["base_temp"] + 0.0014 * door_open_total_sec + float(rng.normal(0.0, 0.45)),
                2,
            )
            temp_max = round(temp_avg + float(np.clip(rng.normal(1.2, 0.55), 0.3, 4.0)), 2)
            excursion_count = int(max(0, round((temp_max - 22.0) * 1.6))) if temp_max > 22.0 else 0
            shrinkage_kg = round(
                max(0.0, excursion_count * 1.85 + float(rng.normal(0.25, 0.35))),
                2,
            )

            rows.append(
                {
                    "date": cur_date.isoformat(),
                    "site_id": site_id,
                    "warehouse_id": s_cfg["warehouse_id"],
                    "door_entries": door_entries,
                    "door_open_total_seconds": door_open_total_sec,
                    "temp_avg_c": temp_avg,
                    "temp_max_c": temp_max,
                    "excursion_count": excursion_count,
                    "shrinkage_kg": shrinkage_kg,
                }
            )

    return pd.DataFrame(rows)


def main() -> None:
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    demand_df = generate_weekly_demand()
    climate_df = generate_vault_climate_door()

    demand_path = DATA_DIR / "synthetic_weekly_demand.csv"
    climate_path = DATA_DIR / "synthetic_vault_climate_door.csv"

    demand_df.to_csv(demand_path, index=False)
    climate_df.to_csv(climate_path, index=False)

    print(f"[synthetic] {demand_path.name}: {len(demand_df)} filas")
    print(f"[synthetic] {climate_path.name}: {len(climate_df)} filas")


if __name__ == "__main__":
    main()
