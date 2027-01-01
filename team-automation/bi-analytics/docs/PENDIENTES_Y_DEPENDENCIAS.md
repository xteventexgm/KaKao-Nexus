# Pendientes y Dependencias — `team-automation/bi-analytics/`

> **Ámbito:** únicamente tareas y dependencias propias del flujo de **`team-automation/bi-analytics/`** (esquema estrella `analytics.*`, ETL/ELT, vistas KPI/drill-down, Metabase `:3001`, analítica diagnóstica y modelo predictivo 14 días).  
> **Última revisión:** 31 de diciembre de 2026 (`origin/main` `7ca2c50` — PR #16, #17 y #18 mergeados; **ETL + ML + diagnóstica + `kakao_bi_ro` + Metabase verificados tanto en local como en Cloud `https://kakao-nexus.duckdns.org/bi`**).

---

## Bloque de tareas completadas

| Requisito previo para BI/ML | Responsable | Estado | Día ejecutado | Evidencia / Ubicación |
|---|---|---|---|---|
| **Esquema vacío `analytics` en PostgreSQL 18** | Auto 2 (`ops/`) | ✅ Completado | 28 Dic 2026 | `init-schemas.sql` en `main` (PR #1, #11) |
| **Modelo fuente `public.*` congelado** | Equipo 1 (Core) | ✅ Completado | 28–29 Dic 2026 | `team-core/backend/prisma/schema.prisma` + `seed.ts` en `main` |
| **DDL fuente `iot.*` (hypertables + compresión 7 d)** | Equipo 2 (Auto 1) | ✅ Completado | 30 Dic 2026 | `team-automation/iot-ingestion-svc/sql/01_init_iot_hypertables.sql` en `main` (PR #8, #9 y #15 `e005395`) |
| **Catálogo preliminar `esquemas-iot-analytics.md` y `catalogo-kpi.md`** | Equipo 3 (Docs/QA) | ✅ Completado | 29–30 Dic 2026 | `main` (`49d2373`, PR #10) |

---

## Bloque Día 3–4 (30–31 Dic)

> *Estado de actividades de `bi-analytics/` y dependencias restantes.* *(Al cierre de este bloque se moverán a `Bloque de tareas completadas`.)*

### 1. Actividades completadas vs faltantes de `bi-analytics/`

| Tarea `bi-analytics/` | Prioridad | Estado | Evidencia / Criterio de cierre |
|---|---|---|---|
| **Código base `bi-analytics/` en `main`** | Alta | ✅ Completado | PR #12 mergeado (`5e2556e`), `pytest` `4/4` en verde, checks GitGuardian/Gitleaks OK |
| **ETL en vivo (`etl/run_etl.py`)** | Alta | ✅ Completado (`public.*` + `iot.*`) | `status = 'SUCCESS'`, **`iot_tables_seen = true`**, `fact_iot_hourly: 2`, `dim_date: 1095`, `fact_inventory_snapshot: 4`, `KPI-04: 31.25%` (`ROJO`), **`KPI-09: 100.00%`** (`VERDE`, `has_data: t`, `denominator: 2`). *`fact_biometric_events` se poblará tras `QA-03` físico (`bio-01`)* |
| **Persistencia ML en BD (`ML_PERSIST_TO_DB=true`)** | Alta | ✅ Completado | `gbr-demand-v1` guardado en `analytics.ml_model_metrics` (`MAE 20.044`, `RMSE 27.801`, `MAPE 6.961%`) y `24` filas en `analytics.demand_forecast_14d` |
| **Rol `kakao_bi_ro` + prueba de aislamiento** | Alta | ✅ Completado | `analytics.v_kpis_by_site` → `30` filas OK; `public.users` y `public.user_biometrics` → `ERROR: permission denied` |
| **Persistencia DB en `ml/diagnostic_analysis.py` (`BI-01`)** | Media | ✅ Completado | Ejecutado en vivo con `ML_PERSIST_TO_DB=true`: **`3` filas** persistidas en `analytics.diagnostic_correlations` (`BOD-MCH-A`, `BOD-GYE-PT`, `BOD-UIO-BQ`); `pytest` `4/4` PASS |
| **Publicar dashboard en Metabase (`:3001`, `BI-02`)** | Alta | ✅ Completado | Wizard completado (`v0.66.3.5`), rol `kakao_bi_ro` conectado solo a `analytics` (`19` objetos; `public.users`, `public.user_biometrics` e `iot.telemetry_climate` → `DENIED`). Dashboard **`id=2`** con **`10/10` tarjetas verificadas visualmente en Chrome** sin errores SQL (`HTTP 200`, `dashcards: 10`). **`NEXT_PUBLIC_METABASE_EMBED_URL=http://localhost:3001/public/dashboard/284bfc69-d522-456b-8fb3-7c17377d69ec`**. Capturas en `metabase/screenshots/` (`01`..`04`). *(Pulido visual opcional: colores rojo/gris/verde en barra global y ancho completo en tablas KPI)* |
| **Reconciliación SQL vs API Core (`REQ-QA-03` / `BI-03`)** | Alta | ✅ Completado | Comparadas `30/30` filas (`SEDE-MCH`, `SEDE-GYE`, `SEDE-UIO` × `10` KPIs): **`7/7` valores activos exactos**, **`30/30` `has_data` y denominadores idénticos**. `23/30` difieren solo en etiqueta sin datos (`SIN_DATOS`/`NULL` vs `AMBAR`/`0`). Documentadas `6` diferencias latentes de grano/umbral en `docs/RECONCILIACION_KPI_SQL_VS_API.md` |
| **Replicar ETL + ML + Metabase (`kakao_bi_ro`) en la VM Cloud (`/bi`)** | Media | ✅ Completado | Ejecutado en Cloud (`7ca2c50`): `run_etl.py` **`SUCCESS`** (`iot_tables_seen: true`), `train_forecast.py` **`gbr-demand-v1`** (`MAE 20.044`, `MAPE 6.961%`, `24` filas), `diagnostic_analysis.py` (`3` filas), **`kakao_bi_ro`** aislado (`analytics.v_kpis_by_site=30` OK; `public.users`, `public.user_biometrics`, `iot.telemetry_climate` **`DENIED`**), Metabase `v0.66.4.4` **`10/10` tarjetas** (`id=2`, `<base href="/bi/">`). Embed Cloud: **`NEXT_PUBLIC_METABASE_EMBED_URL=https://kakao-nexus.duckdns.org/bi/public/dashboard/ebb3577f-5003-410e-b2c7-dc43bc26ba77`** (`HTTP 200`, `TLS=0`) |
| **Pulido visual de dashboard Metabase (opcional demo)** | Baja | ⏳ Opcional | Colorear barras `ROJO`/`SIN_DATOS`/`VERDE` en `Estado Global KPIs` y ensanchar tablas `10 KPIs` / `ML Métricas` para evitar scroll interno en `~1364 px` |

### 2. Dependencias de otros equipos requeridas por `bi-analytics/`

- **Líder del Proyecto:** aprobar definiciones finales de **`catalogo-kpi.md`** (en `MATRIZ_DEPENDENCIAS_Y_DECISIONES.md` §3 se sugiere ventana acumulada para demo).
- **Equipo 1 — Core (`Dev 1` Backend + `Dev 2` Web):**
  - *Dev 1:* **PR #18 (`7ca2c50`) ya mergeó `BE-02`** (`notIn: ['ANULADA', 'COMPENSADA']` en `getAiKpis`) y **`BE-03`** (`getAiForecast` leyendo `analytics.ml_model_metrics` y `analytics.demand_forecast_14d`) en `main`. Las `6` divergencias latentes de `docs/RECONCILIACION_KPI_SQL_VS_API.md` siguen a la espera de decisión ejecutiva del Líder (`KPI-05`, `KPI-02`, `KPI-06`).
  - *Dev 2:* `H-02` visual ya implementado (`245158b`); configurar **`NEXT_PUBLIC_METABASE_EMBED_URL=https://kakao-nexus.duckdns.org/bi/public/dashboard/ebb3577f-5003-410e-b2c7-dc43bc26ba77`** (Cloud `HTTP 200`, `TLS=0`) o `http://localhost:3001/public/dashboard/284bfc69-d522-456b-8fb3-7c17377d69ec` (local).
- **Equipo 2 — Auto 1 (`IoT / Biometría`):** telemetría de clima/puerta (`env-01`/`door-01`) ya ingestada en `iot.*` y reflejada en `fact_iot_hourly: 2` (`KPI-09: 100.00%`); falta ejecutar la prueba física **`QA-03`** de `bio-01` para poblar `fact_biometric_events`.
- **Equipo 3 — Docs/QA:** archivar la evidencia del aislamiento **`kakao_bi_ro`** (`public.*` e `iot.*` denegados), reconciliación **`docs/RECONCILIACION_KPI_SQL_VS_API.md`** (`REQ-QA-03` / `REQ-QA-11`), métricas ML y capturas/URLs de Metabase (Cloud: `https://kakao-nexus.duckdns.org/bi/public/dashboard/ebb3577f-5003-410e-b2c7-dc43bc26ba77`, local: `http://localhost:3001/public/dashboard/284bfc69-d522-456b-8fb3-7c17377d69ec`).
