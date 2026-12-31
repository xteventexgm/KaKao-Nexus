# Guía Completa de `team-automation/bi-analytics/` — KAKAO NEXUS

> **Autor / Responsable:** Equipo 2 — Automatizador 2 (BI, IA, DevOps & Cloud)  
> **Rama:** `feat/ai-bi-ops-cortex`  
> **Fecha de verificación unitaria y en vivo:** 31 de diciembre de 2026 (`origin/main` `7ca2c50`: PR #12, #14, #16, #17 y PR #18 Core `BE-02`/`BE-03` **mergeados en `main`**)  
> **Ámbito:** Aislado completamente dentro de `team-automation/bi-analytics/`. Solo ejecuta `SELECT` sobre `public.*` (Core) e `iot.*` (Auto 1) y escribe exclusivamente en el esquema **`analytics.*`**.

Esta guía responde las 4 preguntas clave sobre todo lo construido en `bi-analytics/`: **qué tiene**, **qué recibe**, **qué da** y **cómo funciona por dentro**.

---

## 1. ¿Qué TIENE `team-automation/bi-analytics/`?

### 1.1 Inventario de Archivos

| Ruta | Tipo | Propósito |
|---|---|---|
| `sql/01_init_analytics_star_schema.sql` | DDL PostgreSQL | Crea el esquema `analytics`, 4 dimensiones, 7 tablas de hechos, 3 tablas de ML/diagnóstico y `etl_runs` |
| `sql/02_etl_refresh.sql` | ELT SQL idempotente | Carga/upsert desde `public.*` e integración condicional segura desde `iot.*` (`to_regclass`) hacia `analytics.*` |
| `sql/03_kpi_and_drilldown_views.sql` | Vistas BI | 1 vista de los **10 KPIs** (`v_kpis_by_site`) con `has_data` y `denominator`, y 3 vistas de **drill-down** |
| `sql/04_readonly_metabase_role.sql` | Seguridad SQL | Crea el rol de mínimo privilegio **`kakao_bi_ro`** (`SELECT` solo en `analytics.*`, sin claves embebidas) |
| `etl/run_etl.py` | Orquestador Python | Aplica DDL, verifica tablas IoT, ejecuta ELT + vistas y audita el resultado en `analytics.etl_runs` |
| `ml/generate_synthetic_data.py` | Generador de datos | Produce 52 semanas de demanda realista + 180 días de clima/puerta/merma (semilla fija `42`) |
| `ml/train_forecast.py` | ML Predictivo (14 d) | Entrena `GradientBoostingRegressor` vs *Naive*, calcula **MAE, RMSE y MAPE** y exporta pronósticos (DB opcional) |
| `ml/diagnostic_analysis.py` | Analítica diagnóstica | Calcula correlaciones de Pearson por sede/bóveda (puerta abierta vs temperatura, excursiones y merma) |
| `data/synthetic_weekly_demand.csv` | Dataset sintético | `624` filas (52 semanas × 3 sedes × 4 SKUs reales de `seed.ts`) |
| `data/synthetic_vault_climate_door.csv` | Dataset sintético | `540` filas (180 días × 3 bóvedas) |
| `data/demand_forecast_14d.csv` | Salida ML | `24` pronósticos (3 sedes × 4 SKUs × 2 semanas) con intervalo 90 % y bandera de riesgo de quiebre |
| `data/ml_model_metrics.json` | Métricas ML | Evaluación exacta **MAE, RMSE, MAPE** frente a línea base *Naive* |
| `data/diagnostic_correlations.json` | Salida diagnóstica | Correlaciones por sede/bóveda (`BOD-MCH-A`, `BOD-GYE-PT`, `BOD-UIO-BQ`) |
| `docs/RECONCILIACION_KPI_SQL_VS_API.md` | Evidencia QA (`REQ-QA-03`) | Reconciliación completa 3 sedes × 10 KPIs (`30/30` `has_data` y denominadores, `7/7` valores activos exactos, 6 divergencias latentes documentadas) |
| `metabase/METABASE_SETUP_GUIDE.md` | Guía Metabase | Paso a paso + dashboard publicado en `:3001` (rol `kakao_bi_ro`, 10 tarjetas, `NEXT_PUBLIC_METABASE_EMBED_URL`) |
| `tests/test_bi_ml.py` | Tests `pytest` | 4 pruebas unitarias: datasets, superación de *Naive* + `MAPE < 15%`, correlaciones y aislamiento/privacidad SQL |
| `requirements.txt` / `.env.example` / `README.md` | Soporte | Dependencias Python (`psycopg`, `pandas`, `numpy`, `scikit-learn`, `python-dotenv`, `pytest`), plantilla sin secretos y arranque rápido |

### 1.2 Modelo Estrella (`analytics.*`)

- **4 Dimensiones:**
  - `analytics.dim_date` (calendario `2025-01-01` .. `2027-12-31`, `date_key = YYYYMMDD`).
  - `analytics.dim_site` (`SEDE-MCH`, `SEDE-GYE`, `SEDE-UIO`).
  - `analytics.dim_product` (`CAC-ARR-001`, `CAC-COB-070`, `CAC-NIB-001`, `CAC-BAR-075`).
  - `analytics.dim_customer` *(seudonimizada: omite nombre real, `tax_id`, `email` y `phone`)*.
- **7 Tablas de Hechos:**
  - `analytics.fact_sales` — grano: 1 fila por `sales_item` (evita duplicar `total_amount`).
  - `analytics.fact_inventory_movements` — grano: 1 fila por movimiento de kardex.
  - `analytics.fact_inventory_snapshot` — stock actual y valoración monetaria por bóveda/lote.
  - `analytics.fact_procurement_otif` — grano: 1 fila por OC (consolida recepciones parciales + tiempo de aprobación solo `ORDEN_COMPRA`).
  - `analytics.fact_crm_opportunities` — pipeline CRM y estado ganado/perdido.
  - `analytics.fact_biometric_events` *(minimizada: omite `template_hash`, imágenes y `employee_code`)*.
  - `analytics.fact_iot_hourly` — resumen horario de clima (`env-*`), excursiones, puerta abierta (`door-*`), tolva (`stock-*`) y alertas.
- **3 Tablas de Analítica Avanzada + 1 de Control:**
  - `analytics.demand_forecast_14d`, `analytics.ml_model_metrics`, `analytics.diagnostic_correlations` y `analytics.etl_runs`.

---

## 2. ¿Qué RECIBE?

| Fuente | Objetos / Parámetros | Tipo de acceso | Notas de contrato |
|---|---|---|---|
| Esquema `public.*` (Core) | `sites`, `warehouses`, `products`, `customers`, `batches`, `sales_orders`, `sales_items`, `invoices`, `stock_movements`, `inventory_stocks`, `suppliers`, `purchase_orders`, `receptions`, `approval_requests`, `opportunities`, `iot_alerts`, `biometric_access_logs` | **Solo `SELECT`** | Alineado exactamente con `team-core/backend/prisma/schema.prisma` |
| Esquema `iot.*` (Auto 1) | `telemetry_climate`, `telemetry_door_stock`, `biometric_events` | **Solo `SELECT` condicional** | Alineado con `team-automation/iot-ingestion-svc/sql/01_init_iot_hypertables.sql`; verificado con `to_regclass(...)` |
| Variables de entorno (`.env`) | `DATABASE_URL`, `TZ`, `ML_FORECAST_HORIZON_DAYS`, `ML_HISTORY_WEEKS`, `ML_RANDOM_SEED`, `ML_PERSIST_TO_DB` | Entrada CLI | Sin contraseñas ni valores `dev_only_*` embebidos |
| Variable `psql` | `-v bi_ro_password="$BI_RO_PASSWORD"` | Solo al ejecutar `04_readonly_metabase_role.sql` | Evita almacenar credenciales en Git |

---

## 3. ¿Qué DA (expone)?

| Salida | Consumidor | Contenido / Garantía |
|---|---|---|
| Vista `analytics.v_kpis_by_site` | Metabase (`:3001`), auditoría BI, futuro `ai-assistant-svc` | Los **10 KPIs** por sede con `value`, `target`, `unit`, `has_data`, `denominator`, `kpi_status` (`VERDE`/`AMBAR`/`ROJO`/`SIN_DATOS`) y `origin` |
| Vista `analytics.v_drilldown_commercial` | Metabase (Drill-down 1) | Sede → Categoría / Cliente seudonimizado → Lote vendido (`item_revenue_usd`, `item_cost_usd`, `item_margin_usd`) |
| Vista `analytics.v_drilldown_quality_iot` | Metabase (Drill-down 2) | Cuarentena / Stock valorado → Bóveda → Excursiones térmicas, puerta abierta y alertas |
| Vista `analytics.v_drilldown_procurement_otif` | Metabase (Drill-down 3) | OTIF consolidado por OC → Proveedor → Aprobación (`BIOMETRIC_PHYSICAL` vs `WEB` / `MOBILE`) |
| Rol `kakao_bi_ro` | Metabase OSS (`:3001`) | Mínimo privilegio: `SELECT` únicamente sobre `analytics.*` (acceso revocado a `public` e `iot`) |
| `data/demand_forecast_14d.csv` + tabla `analytics.demand_forecast_14d` | Metabase / `GET /api/v1/ai-tools/forecast` *(PR #18 `BE-03`)* | Pronóstico 14 días (`predicted_qty`, `naive_baseline_qty`, intervalo 90 % y `stockout_risk_flag`) |
| `data/ml_model_metrics.json` + tabla `analytics.ml_model_metrics` | Docs/QA / defensa | Métricas reproducibles **MAE, RMSE y MAPE** frente a línea base *Naive* |
| `data/diagnostic_correlations.json` | Docs/QA / defensa | Correlaciones de Pearson puerta abierta vs temperatura, excursiones y merma por bóveda |
| Tabla `analytics.etl_runs` | Ops / QA | Auditoría de cada corrida ETL (`status`, `iot_tables_seen`, `rows_loaded`, `error_message`) |

---

## 4. ¿Cómo FUNCIONA por dentro?

### 4.1 Flujo ETL/ELT y Analítica

```mermaid
flowchart LR
    PUB[("public.*\n(Core ERP/SCM/CRM/WF)")] -->|"SELECT (solo lectura)"| ETL["etl/run_etl.py\n+ 02_etl_refresh.sql"]
    IOT[("iot.*\n(Auto 1 TimescaleDB)")] -->|"SELECT condicional\n(to_regclass)"| ETL
    ETL --> ANA[("analytics.*\n(4 dim + 7 fact + etl_runs)")]
    ANA --> VIEWS["v_kpis_by_site (10 KPIs)\n+ 3 vistas drill-down"]
    VIEWS -->|"rol kakao_bi_ro\n(solo SELECT)"| MB["Metabase OSS (:3001)"]
    SYN["ml/generate_synthetic_data.py\n(52 sem / 180 d)"] --> ML["ml/train_forecast.py\n(GBR vs Naive)"]
    SYN --> DIAG["ml/diagnostic_analysis.py\n(Pearson)"]
    ML -.->|"ML_PERSIST_TO_DB=true"| ANA
```

### 4.2 Reglas de Calidad, Privacidad y Honestidad BI
1. **Idempotencia:** dimensiones y hechos usan `ON CONFLICT ... DO UPDATE/DO NOTHING`; `fact_inventory_snapshot` se reemplaza dentro de la misma transacción `BEGIN ... COMMIT`.
2. **Grano correcto (`catalogo-kpi.md`):**
   - `fact_sales` trabaja a nivel `sales_item` (`item_revenue_usd = subtotal`).
   - `fact_procurement_otif` trabaja a nivel `purchase_order`, evitando doble conteo con recepciones parciales.
   - `KPI-06` filtra exclusivamente `approval_type = 'ORDEN_COMPRA'`.
3. **Ausencia honesta de datos (`H-01..H-03`):** si `denominator = 0`, `v_kpis_by_site` devuelve `has_data = FALSE`, `value = NULL` y `kpi_status = 'SIN_DATOS'`. Nunca devuelve `98.8` ni `100` ficticios.
4. **Privacidad por diseño:** ni `email`/`phone`/`tax_id`/nombre de clientes ni `template_hash`/`employee_code`/imágenes biométricas entran a `analytics.*`.

### 4.3 Evidencia de Verificación Local y en Vivo (30 Dic 2026)

- **Entorno:** Python `3.12.4` (`.venv` aislado), `psycopg 3.3.11`, `pandas 2.3.3`, `numpy 2.6.0`, `scikit-learn 1.10.0`, `pytest 8.4.2`.
- **ETL en vivo con capa `iot.*` activa (`etl/run_etl.py` contra `kakao-postgres` con Core + Auto 1):** **`status: "SUCCESS"`**, **`iot_tables_seen: true`**, `fact_iot_hourly: 2`, `dim_date: 1095`, `dim_site: 3`, `dim_product: 4`, `dim_customer: 1`, `fact_inventory_snapshot: 4`, `fact_procurement_otif: 1`, `fact_crm_opportunities: 1`.
- **Vistas SQL verificadas en vivo (`analytics.v_kpis_by_site`, `SEDE-MCH`):**
  - `KPI-04` (cuarentena): **`31.25%`** (`denominator: 80.000`, `has_data: t`, `ROJO` — coincide con `QR-MCH-QUAR-001`).
  - `KPI-09` (salud/cumplimiento IoT): **`100.00%`** (`denominator: 2`, `has_data: t`, `VERDE`).
  - `KPI-03`: `100.00%` (`VERDE`); `KPI-08`: `0.00` (`ROJO`).
  - KPIs sin denominador aún (`01, 02, 05, 06, 07, 10`): **`NULL` / `has_data: false` / `SIN_DATOS`**.
  - Vistas drill-down: `v_drilldown_commercial` (`0`), `v_drilldown_quality_iot` (`4`), `v_drilldown_procurement_otif` (`1`).
- **Aislamiento de rol `kakao_bi_ro` verificado en vivo:**
  - `SELECT count(*) FROM analytics.v_kpis_by_site` → **`30` filas OK** (`3` sedes × `10` KPIs).
  - `SELECT count(*) FROM public.users` → **`ERROR: permission denied for table users`**.
  - `SELECT count(*) FROM public.user_biometrics` → **`ERROR: permission denied for table user_biometrics`**.
- **Modelo predictivo (`GradientBoostingRegressor` vs *Naive*, persistido en `analytics.ml_model_metrics` y `analytics.demand_forecast_14d` — `24` filas):**
  - `MAE`: **`20.044`** vs naive `21.268`
  - `RMSE`: **`27.801`** vs naive `30.501`
  - `MAPE`: **`6.961 %`** vs naive `7.457 %` (`beats_baseline: true`, `meets_target_15pct: true` — meta DOC-03 `< 15 %`)
- **Correlaciones diagnósticas (`180` días × `3` bóvedas, persistidas en vivo en `analytics.diagnostic_correlations`: `3` filas):**
  - `BOD-MCH-A`: puerta vs temp **`0.8742`**, puerta vs excursión **`0.7977`**, excursión vs merma **`0.9947`**
  - `BOD-GYE-PT`: puerta vs temp **`0.8406`**, puerta vs excursión **`0.7321`**, excursión vs merma **`0.9924`**
  - `BOD-UIO-BQ`: puerta vs temp **`0.8130`**, puerta vs excursión **`0.5314`**, excursión vs merma **`0.9578`**
- **Pruebas unitarias (`pytest`):** **`4 passed in 8.03s`**.
- **Compilación y seguridad:** `py_compile` de `etl/run_etl.py` OK; escaneo sin secretos ni `dev_only_*`.
- **Metabase OSS (`v0.66.3.5`, `:3001`) publicado con `kakao_bi_ro` (`BI-02`):**
  - Base `KAKAO NEXUS Analytics (RO)` sincronizada con `19` objetos exclusivos de `analytics.*` (`public.*` e `iot.telemetry_climate` verificados `DENIED`).
  - Dashboard **`KAKAO NEXUS — Gerencia BI (10 KPIs, 3 Drill-Downs & ML)`** (`id=2`, **`10` tarjetas** ejecutadas sin errores SQL: 3 sedes × 10 KPIs, barra global KPIs, 3 drill-downs, pronóstico ML 14d, métricas ML y correlaciones diagnósticas).
  - Enlace público activo (`HTTP 200`, `dashcards: 10`): `NEXT_PUBLIC_METABASE_EMBED_URL=http://localhost:3001/public/dashboard/284bfc69-d522-456b-8fb3-7c17377d69ec`.
  - *Verificación visual en navegador (`2026-12-30`):* **10/10 tarjetas renderizadas sin errores SQL ni spinners** (`0` errores, todas las llamadas HTTP `202`). Capturas archivadas en `metabase/screenshots/` (`01_kpis_mch_gye.png`, `02_kpis_uio_global.png`, `03_drilldowns_1_2_3.png`, `04_ml_y_correlaciones.png`).
- **Reconciliación SQL vs API Core (`REQ-QA-03` / `BI-03`):** **`7/7` valores activos exactos**, **`30/30` `has_data` y denominadores iguales** (`SEDE-MCH`, `SEDE-GYE`, `SEDE-UIO`). Ver detalle y 6 diferencias latentes de grano/umbral en [RECONCILIACION_KPI_SQL_VS_API.md](RECONCILIACION_KPI_SQL_VS_API.md).
- **Despliegue BI en Cloud (`https://kakao-nexus.duckdns.org/bi`, 31 Dic 2026):** `run_etl.py` (`SUCCESS`, `iot_tables_seen: true`), `train_forecast.py` (`gbr-demand-v1`, `24` filas), `diagnostic_analysis.py` (`3` filas), aislamiento `kakao_bi_ro` (`analytics: 30` OK; `public.*`/`iot.*`: `DENIED`), Metabase `v0.66.4.4` (`10/10` tarjetas, `<base href="/bi/">`), URL pública **`https://kakao-nexus.duckdns.org/bi/public/dashboard/ebb3577f-5003-410e-b2c7-dc43bc26ba77`** (`HTTP 200`, `TLS=0`).
