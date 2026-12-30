"""Entrenamiento y evaluacion del modelo predictivo de demanda a 14 dias (DOC-03 §5.3).

Compara GradientBoostingRegressor (features de calendario + rezagos + media movil)
contra una linea base Naive (ultima semana observada), reportando MAE, RMSE y MAPE.
Meta obligatoria DOC-03: MAPE < 15% y superar a la linea base.

Opcionalmente persiste en `analytics.demand_forecast_14d` y `analytics.ml_model_metrics`
si `ML_PERSIST_TO_DB=true` y `DATABASE_URL` esta definida.
"""

from __future__ import annotations

import json
import math
import os
import sys
import uuid
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

from dotenv import load_dotenv
import numpy as np
import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.ensemble import GradientBoostingRegressor
from sklearn.metrics import mean_absolute_error, root_mean_squared_error
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder

BASE_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = BASE_DIR / "data"
MODEL_VERSION = "gbr-demand-v1"
HORIZON_DAYS = 14


def compute_mape_pct(y_true: np.ndarray, y_pred: np.ndarray) -> float:
    eps = 1e-9
    return float(np.mean(np.abs((y_true - y_pred) / np.maximum(np.abs(y_true), eps))) * 100.0)


def build_features(df: pd.DataFrame) -> pd.DataFrame:
    out = df.sort_values(["site_id", "sku", "week_index"]).copy()
    grp = out.groupby(["site_id", "sku"])["demand_qty"]
    out["lag_1"] = grp.shift(1)
    out["lag_2"] = grp.shift(2)
    out["lag_4"] = grp.shift(4)
    out["rolling_mean_4"] = grp.transform(lambda s: s.shift(1).rolling(4).mean())
    out["sin_week"] = np.sin(2.0 * np.pi * out["iso_week"] / 52.0)
    out["cos_week"] = np.cos(2.0 * np.pi * out["iso_week"] / 52.0)
    return out.dropna(subset=["lag_1", "lag_2", "lag_4", "rolling_mean_4"]).reset_index(drop=True)


def build_pipeline(seed: int = 42) -> Pipeline:
    cat_cols = ["site_id", "sku"]
    num_cols = ["month", "promo_flag", "lag_1", "lag_2", "lag_4", "rolling_mean_4", "sin_week", "cos_week"]
    pre = ColumnTransformer(
        [
            ("cat", OneHotEncoder(handle_unknown="ignore"), cat_cols),
            ("num", "passthrough", num_cols),
        ]
    )
    reg = GradientBoostingRegressor(
        n_estimators=180,
        learning_rate=0.05,
        max_depth=3,
        random_state=seed,
    )
    return Pipeline([("pre", pre), ("reg", reg)])


def train_and_evaluate(demand_df: pd.DataFrame, seed: int = 42, test_weeks: int = 8) -> dict:
    feat_df = build_features(demand_df)
    max_week = int(feat_df["week_index"].max())
    cutoff = max_week - test_weeks

    train_df = feat_df[feat_df["week_index"] <= cutoff].copy()
    test_df = feat_df[feat_df["week_index"] > cutoff].copy()

    feature_cols = ["site_id", "sku", "month", "promo_flag", "lag_1", "lag_2", "lag_4", "rolling_mean_4", "sin_week", "cos_week"]
    pipe = build_pipeline(seed=seed)
    pipe.fit(train_df[feature_cols], train_df["demand_qty"])

    y_test = test_df["demand_qty"].to_numpy()
    y_pred = np.maximum(0.0, pipe.predict(test_df[feature_cols]))
    y_naive = test_df["lag_1"].to_numpy()

    mae = float(mean_absolute_error(y_test, y_pred))
    rmse = float(root_mean_squared_error(y_test, y_pred))
    mape = compute_mape_pct(y_test, y_pred)

    naive_mae = float(mean_absolute_error(y_test, y_naive))
    naive_rmse = float(root_mean_squared_error(y_test, y_naive))
    naive_mape = compute_mape_pct(y_test, y_naive)

    # Residual std para intervalo orientativo 90%
    resid_std = float(np.std(y_test - y_pred))

    # Reentrenar sobre todo el historico para pronostico futuro de 2 semanas (14 dias)
    pipe.fit(feat_df[feature_cols], feat_df["demand_qty"])

    forecast_rows: list[dict] = []
    history = demand_df.sort_values(["site_id", "sku", "week_index"]).copy()
    for (site_id, sku), grp in history.groupby(["site_id", "sku"]):
        recent_vals = grp["demand_qty"].tolist()
        last_date = date.fromisoformat(str(grp["week_start"].iloc[-1]))
        naive_ref = float(recent_vals[-1])

        for step in (1, 2):
            fk_date = last_date + timedelta(weeks=step)
            iso_w = fk_date.isocalendar()[1]
            row = pd.DataFrame(
                [
                    {
                        "site_id": site_id,
                        "sku": sku,
                        "month": fk_date.month,
                        "promo_flag": int(fk_date.month in (2, 12) and sku in ("CAC-BAR-075", "CAC-COB-070")),
                        "lag_1": recent_vals[-1],
                        "lag_2": recent_vals[-2],
                        "lag_4": recent_vals[-4],
                        "rolling_mean_4": float(np.mean(recent_vals[-4:])),
                        "sin_week": math.sin(2.0 * math.pi * iso_w / 52.0),
                        "cos_week": math.cos(2.0 * math.pi * iso_w / 52.0),
                    }
                ]
            )
            pred_val = max(0.0, float(pipe.predict(row[feature_cols])[0]))
            recent_vals.append(pred_val)
            forecast_rows.append(
                {
                    "model_version": MODEL_VERSION,
                    "site_id": site_id,
                    "sku": sku,
                    "forecast_week_start": fk_date.isoformat(),
                    "horizon_days": HORIZON_DAYS,
                    "predicted_qty": round(pred_val, 2),
                    "naive_baseline_qty": round(naive_ref, 2),
                    "lower_bound_qty": round(max(0.0, pred_val - 1.645 * resid_std), 2),
                    "upper_bound_qty": round(pred_val + 1.645 * resid_std, 2),
                    "stockout_risk_flag": bool(pred_val > naive_ref * 1.15),
                }
            )

    metrics = {
        "run_id": str(uuid.uuid4()),
        "model_name": "GradientBoostingRegressor",
        "model_version": MODEL_VERSION,
        "target_horizon_days": HORIZON_DAYS,
        "train_rows": int(len(train_df)),
        "test_rows": int(len(test_df)),
        "mae": round(mae, 3),
        "rmse": round(rmse, 3),
        "mape_pct": round(mape, 3),
        "naive_mae": round(naive_mae, 3),
        "naive_rmse": round(naive_rmse, 3),
        "naive_mape_pct": round(naive_mape, 3),
        "beats_baseline": bool(mape < naive_mape and mae < naive_mae),
        "meets_target_15pct": bool(mape < 15.0),
        "evaluated_at": datetime.now(timezone.utc).isoformat(),
    }

    return {"metrics": metrics, "forecasts": forecast_rows}


def persist_to_postgres(database_url: str, result: dict) -> None:
    import psycopg

    m = result["metrics"]
    with psycopg.connect(database_url, autocommit=False) as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                INSERT INTO analytics.ml_model_metrics (
                  run_id, model_name, model_version, target_horizon_days,
                  train_rows, test_rows, mae, rmse, mape_pct,
                  naive_mae, naive_rmse, naive_mape_pct,
                  beats_baseline, meets_target_15pct, evaluated_at
                ) VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)
                """,
                (
                    m["run_id"], m["model_name"], m["model_version"], m["target_horizon_days"],
                    m["train_rows"], m["test_rows"], m["mae"], m["rmse"], m["mape_pct"],
                    m["naive_mae"], m["naive_rmse"], m["naive_mape_pct"],
                    m["beats_baseline"], m["meets_target_15pct"], m["evaluated_at"],
                ),
            )
            for fc in result["forecasts"]:
                cur.execute(
                    """
                    INSERT INTO analytics.demand_forecast_14d (
                      model_version, generated_at, site_id, sku, forecast_week_start,
                      horizon_days, predicted_qty, naive_baseline_qty,
                      lower_bound_qty, upper_bound_qty, stockout_risk_flag
                    ) VALUES (%s, NOW(), %s, %s, %s, %s, %s, %s, %s, %s, %s)
                    ON CONFLICT (model_version, site_id, sku, forecast_week_start) DO UPDATE SET
                      generated_at       = NOW(),
                      predicted_qty      = EXCLUDED.predicted_qty,
                      naive_baseline_qty = EXCLUDED.naive_baseline_qty,
                      lower_bound_qty    = EXCLUDED.lower_bound_qty,
                      upper_bound_qty    = EXCLUDED.upper_bound_qty,
                      stockout_risk_flag = EXCLUDED.stockout_risk_flag
                    """,
                    (
                        fc["model_version"], fc["site_id"], fc["sku"], fc["forecast_week_start"],
                        fc["horizon_days"], fc["predicted_qty"], fc["naive_baseline_qty"],
                        fc["lower_bound_qty"], fc["upper_bound_qty"], fc["stockout_risk_flag"],
                    ),
                )
        conn.commit()


def main() -> int:
    load_dotenv(BASE_DIR / ".env")
    demand_path = DATA_DIR / "synthetic_weekly_demand.csv"
    if not demand_path.exists():
        print(f"ERROR: No existe {demand_path}. Ejecute primero ml/generate_synthetic_data.py", file=sys.stderr)
        return 1

    seed = int(os.getenv("ML_RANDOM_SEED", "42"))
    df = pd.read_csv(demand_path)
    result = train_and_evaluate(df, seed=seed)

    metrics_path = DATA_DIR / "ml_model_metrics.json"
    forecast_path = DATA_DIR / "demand_forecast_14d.csv"

    metrics_path.write_text(json.dumps(result["metrics"], indent=2, ensure_ascii=False), encoding="utf-8")
    pd.DataFrame(result["forecasts"]).to_csv(forecast_path, index=False)

    print(json.dumps(result["metrics"], indent=2, ensure_ascii=False))
    print(f"[ml] Guardado: {forecast_path.name} ({len(result['forecasts'])} filas)")

    if os.getenv("ML_PERSIST_TO_DB", "false").lower() == "true":
        db_url = os.getenv("DATABASE_URL")
        if not db_url:
            print("ERROR: ML_PERSIST_TO_DB=true requiere DATABASE_URL.", file=sys.stderr)
            return 1
        persist_to_postgres(db_url, result)
        print("[ml] Resultados persistidos en analytics.ml_model_metrics y analytics.demand_forecast_14d")

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
