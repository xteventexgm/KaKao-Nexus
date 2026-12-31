"""Pruebas unitarias de `team-automation/bi-analytics/` (ML, correlacion diagnostica y SQL)."""

from pathlib import Path

from ml.diagnostic_analysis import compute_correlations
from ml.generate_synthetic_data import generate_vault_climate_door, generate_weekly_demand
from ml.train_forecast import train_and_evaluate

BASE_DIR = Path(__file__).resolve().parent.parent


def test_synthetic_demand_covers_all_sites_and_skus():
    df = generate_weekly_demand(weeks=52, seed=42)
    assert len(df) == 52 * 3 * 4
    assert set(df["site_id"]) == {"SEDE-MCH", "SEDE-GYE", "SEDE-UIO"}
    assert set(df["sku"]) == {"CAC-ARR-001", "CAC-COB-070", "CAC-NIB-001", "CAC-BAR-075"}
    assert (df["demand_qty"] > 0).all()


def test_forecast_model_beats_naive_and_meets_mape_target():
    df = generate_weekly_demand(weeks=52, seed=42)
    result = train_and_evaluate(df, seed=42, test_weeks=8)
    m = result["metrics"]

    assert m["mape_pct"] < 15.0, f"MAPE esperado < 15%, obtenido {m['mape_pct']}"
    assert m["beats_baseline"] is True
    assert len(result["forecasts"]) == 3 * 4 * 2  # 3 sedes x 4 SKUs x 2 semanas (14 dias)
    for row in result["forecasts"]:
        assert row["lower_bound_qty"] <= row["predicted_qty"] <= row["upper_bound_qty"]


def test_diagnostic_correlation_detects_door_vs_temp_relationship():
    df = generate_vault_climate_door(days=180, seed=42)
    corrs = compute_correlations(df)
    assert len(corrs) == 3
    for row in corrs:
        assert row["corr_door_vs_temp"] is not None
        assert row["corr_door_vs_temp"] > 0.3
        assert row["corr_excursion_vs_shrinkage"] is not None
        assert row["corr_excursion_vs_shrinkage"] > 0.5


def test_sql_scripts_respect_schema_isolation_and_privacy():
    ddl = (BASE_DIR / "sql" / "01_init_analytics_star_schema.sql").read_text(encoding="utf-8")
    etl = (BASE_DIR / "sql" / "02_etl_refresh.sql").read_text(encoding="utf-8")
    views = (BASE_DIR / "sql" / "03_kpi_and_drilldown_views.sql").read_text(encoding="utf-8")

    # Cero modificaciones DDL/DML sobre esquemas public o iot
    for forbidden in ("CREATE TABLE public.", "ALTER TABLE public.", "INSERT INTO public.", "CREATE TABLE iot.", "INSERT INTO iot."):
        assert forbidden not in ddl
        assert forbidden not in etl
        assert forbidden not in views

    # Sin PII de clientes ni hashes biometricos en tablas analytics
    dim_cust_block = ddl.split("CREATE TABLE IF NOT EXISTS analytics.dim_customer")[1].split(");")[0]
    for pii in ("email", "phone", "tax_id"):
        assert pii not in dim_cust_block

    fact_bio_block = ddl.split("CREATE TABLE IF NOT EXISTS analytics.fact_biometric_events")[1].split(");")[0]
    assert "template_hash" not in fact_bio_block
    assert "employee_code" not in fact_bio_block

    # Sin datos falsos 98.8 en SQL ejecutable (ignorando comentarios) / SIN_DATOS presente
    views_code = "\n".join(line.split("--")[0] for line in views.splitlines())
    assert "98.8" not in views_code
    assert "SIN_DATOS" in views_code
