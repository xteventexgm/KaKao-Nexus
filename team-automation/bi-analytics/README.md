# `team-automation/bi-analytics/` — BI (`analytics.*`), Metabase & ML Predictivo

Módulo de **Equipo 2 / Auto 2** alineado con [DOC-03 §5](../../team-docs-qa/planning/03_Guia_Equipo_Automatizacion_IoT_BI_IA_DevOps.pdf), `team-core/backend/prisma/schema.prisma` (`public.*`), `team-automation/iot-ingestion-svc/sql/01_init_iot_hypertables.sql` (`iot.*`) y `team-docs-qa/data-model/catalogo-kpi.md`.

## Aislamiento Estricto
- **Solo lectura (`SELECT`)** sobre `public.*` (Core) e `iot.*` (Auto 1).
- **Escritura exclusiva** en el esquema **`analytics.*`**.
- **Privacidad:** `dim_customer` seudonimizada (sin `email`, `phone`, `tax_id`, nombre) y `fact_biometric_events` minimizada (sin `template_hash`, imágenes ni `employee_code`).
- **Honestidad BI (`H-01..H-03`):** en `analytics.v_kpis_by_site`, cuando `denominator = 0` se expone `has_data = FALSE`, `value = NULL` y `kpi_status = 'SIN_DATOS'` (nunca `98.8` ni `100` ficticios).

## Estructura
- `sql/01_init_analytics_star_schema.sql` — 4 dimensiones (`dim_date`, `dim_site`, `dim_product`, `dim_customer`), 7 tablas de hechos (`fact_sales`, `fact_inventory_movements`, `fact_inventory_snapshot`, `fact_procurement_otif`, `fact_crm_opportunities`, `fact_biometric_events`, `fact_iot_hourly`), tablas ML/diagnóstico y `etl_runs`.
- `sql/02_etl_refresh.sql` — Carga ELT idempotente con integración condicional hacia `iot.*` (`to_regclass`).
- `sql/03_kpi_and_drilldown_views.sql` — Vista de los **10 KPIs** y vistas de los **3 drill-downs** (`v_drilldown_commercial`, `v_drilldown_quality_iot`, `v_drilldown_procurement_otif`).
- `sql/04_readonly_metabase_role.sql` — Rol `kakao_bi_ro` con mínimo privilegio (solo `SELECT` en `analytics.*`).
- `etl/run_etl.py` — Orquestador Python reproducible con registro de auditoría en `analytics.etl_runs`.
- `ml/generate_synthetic_data.py` — 52 semanas de demanda realista + 180 días de telemetría puerta/clima/merma para `SEDE-MCH`, `SEDE-GYE`, `SEDE-UIO` y los 4 SKUs reales.
- `ml/train_forecast.py` — Pronóstico de demanda **14 días** (`GradientBoostingRegressor` vs *naive*) evaluado con **MAE, RMSE y MAPE (`< 15%`)**.
- `ml/diagnostic_analysis.py` — Correlación puerta abierta vs temperatura/excursiones/merma.
- `metabase/METABASE_SETUP_GUIDE.md` — Configuración de Metabase `:3001`, 10 KPIs, 3 drill-downs y `NEXT_PUBLIC_METABASE_EMBED_URL`.
- `tests/test_bi_ml.py` — Pruebas unitarias de ML, diagnóstico y aislamiento SQL.

## Documentación Detallada
- [BI_ANALYTICS_GUIDE.md](./docs/BI_ANALYTICS_GUIDE.md) — Qué tiene, qué recibe, qué da y cómo funciona por dentro (incluye métricas ML y correlaciones verificadas).
- [PENDIENTES_Y_DEPENDENCIAS.md](./docs/PENDIENTES_Y_DEPENDENCIAS.md) — Qué falta de Auto 2 y qué se necesita de Líder, Core, Auto 1 y Docs/QA para completar el proyecto.

## Inicio Rápido

```powershell
# 1. Crear entorno virtual local (ignorado por .gitignore)
python -m venv team-automation/bi-analytics/.venv
team-automation/bi-analytics/.venv/Scripts/pip install -r team-automation/bi-analytics/requirements.txt

# 2. Generar dataset sintetico, entrenar ML (MAE/RMSE/MAPE) y correlacion diagnostica
team-automation/bi-analytics/.venv/Scripts/python team-automation/bi-analytics/ml/generate_synthetic_data.py
team-automation/bi-analytics/.venv/Scripts/python team-automation/bi-analytics/ml/train_forecast.py
team-automation/bi-analytics/.venv/Scripts/python team-automation/bi-analytics/ml/diagnostic_analysis.py

# 3. Ejecutar pruebas unitarias
team-automation/bi-analytics/.venv/Scripts/pytest team-automation/bi-analytics/tests -v

# 4. Ejecutar ETL contra PostgreSQL (requiere .env con DATABASE_URL)
Copy-Item team-automation/bi-analytics/.env.example team-automation/bi-analytics/.env
team-automation/bi-analytics/.venv/Scripts/python team-automation/bi-analytics/etl/run_etl.py
```
