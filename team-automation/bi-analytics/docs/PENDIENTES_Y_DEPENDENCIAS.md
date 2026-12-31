# Pendientes y Dependencias — `team-automation/bi-analytics/`

> **Ámbito:** únicamente tareas y dependencias propias del flujo de **`team-automation/bi-analytics/`** (esquema estrella `analytics.*`, ETL/ELT, vistas KPI/drill-down, Metabase `:3001`, analítica diagnóstica y modelo predictivo 14 días).  
> **Última revisión:** 30 de diciembre de 2026 (`origin/main` `231b2b3`; PR #1–#4 y #6–#11 ya mergeados; `bi-analytics/` listo para PR desde `feat/ai-bi-ops-cortex`).

---

## Bloque Día 1–2 (28–29 Dic)

> *Constancia de base requerida para `bi-analytics/`.*

| Requisito previo para BI/ML | Responsable | Estado Actual (30 Dic) | Evidencia / Ubicación | Pendiente |
|---|---|---|---|---|
| **Esquema vacío `analytics` en PostgreSQL 18** | Auto 2 (`ops/`) | ✅ Completado | `init-schemas.sql` en `main` (PR #1, #11) | Nada |
| **Modelo fuente `public.*` congelado** | Equipo 1 (Core) | ✅ Completado | `team-core/backend/prisma/schema.prisma` + `seed.ts` en `main` | Nada |
| **DDL fuente `iot.*` (hypertables)** | Equipo 2 (Auto 1) | ✅ Completado | `team-automation/iot-ingestion-svc/sql/01_init_iot_hypertables.sql` en `main` (PR #8 y #9) | Nada |
| **Catálogo preliminar `esquemas-iot-analytics.md` y `catalogo-kpi.md`** | Equipo 3 (Docs/QA) | ✅ Completado | `main` (`49d2373`, PR #10) | Aprobación final del líder |

---

## Bloque Día 3–4 (30–31 Dic)

> *Tareas faltantes y dependencias exclusivas de `bi-analytics/`.*

### 1. Tareas faltantes propias de `bi-analytics/`

| Tarea `bi-analytics/` | Prioridad | Estado | Criterio de cierre |
|---|---|---|---|
| **Subir código base `bi-analytics/` (PR dedicado)** | Alta | ⏳ Por hacer | Commit, push y PR limpio (solo `team-automation/bi-analytics/`, con `pytest` `4/4` en verde y cero secretos) |
| **Ejecutar ETL en vivo (`etl/run_etl.py`)** | Alta | ⏳ Por ejecutar | Correr sobre PostgreSQL integrado con `public.*` seeded + `iot.*` poblado; confirmar `status = 'SUCCESS'` y `iot_tables_seen = true` en `analytics.etl_runs` |
| **Persistir pronóstico ML y correlaciones en BD** | Alta | ⏳ Por ejecutar | Correr `ml/train_forecast.py` con `ML_PERSIST_TO_DB=true` (`analytics.demand_forecast_14d` y `analytics.ml_model_metrics`) y cargar `diagnostic_correlations.json` en `analytics.diagnostic_correlations` |
| **Configurar rol `kakao_bi_ro` en BD integrada** | Alta | ⏳ Por ejecutar | Ejecutar `sql/04_readonly_metabase_role.sql` con `-v bi_ro_password=...` y validar que no tenga acceso a `public` ni `iot` |
| **Publicar dashboard en Metabase (`:3001`)** | Alta | ⏳ Por hacer | Conectar solo esquema `analytics`, crear tarjetas de los **10 KPIs** + **3 drill-downs** + panel predictivo (MAE/RMSE/MAPE), guardar capturas y publicar **`NEXT_PUBLIC_METABASE_EMBED_URL`** |
| **Reconciliación SQL vs API Core (`REQ-QA-03`)** | Alta | ⏳ Por ejecutar | Comparar `analytics.v_kpis_by_site` vs `GET /api/v1/dashboard/kpis` por sede (`SEDE-MCH`, `SEDE-GYE`, `SEDE-UIO`) documentando diferencias de grano/ventana |

### 2. Dependencias de otros equipos requeridas por `bi-analytics/`

- **Líder del Proyecto:** aprobar las definiciones de negocio pendientes de **`catalogo-kpi.md`** antes de congelar las vistas `analytics.*` (`KPI-01` ventana mensual vs acumulada, `KPI-03` conteo físico vs proxy merma, `KPI-04` unidad kg/cuarentena, `KPI-05` grano OC vs recepción, `KPI-08` inventario promedio/anual, `KPI-09` rangos dinámicos, `KPI-10` universo biométrico).
- **Equipo 1 — Core (`Dev 1` Backend + `Dev 2` Web):**
  - *Dev 1:* avisar si cambia alguna columna de `public.*`; acordar si `GET /api/v1/ai-tools/forecast` leerá **`analytics.demand_forecast_14d`** y **`analytics.ml_model_metrics`** (reemplazando `placeholder_until_bi_analytics_pipeline`).
  - *Dev 2:* **`H-02` visual ya implementado** en `main` (`245158b`: `dashboard-view.tsx` renderiza `Sin datos` cuando `hasData === false`, pendiente retest QA); falta consumir **`NEXT_PUBLIC_METABASE_EMBED_URL`** en el portal Web cuando publiquemos Metabase (`:3001`).
- **Equipo 2 — Auto 1 (`IoT / Biometría`):**
  - Poblar muestras reales/simuladas en `iot.telemetry_climate` e `iot.telemetry_door_stock` para llenar `analytics.fact_iot_hourly` y contrastar correlaciones reales en el **Drill-down 2**.
  - Ejecutar la prueba física **`QA-03`** con lector SecuGen `bio-01` (`iot.biometric_events` / `public.biometric_access_logs`) para validar `KPI-10`, `fact_biometric_events` y el **Drill-down 3** (`BIOMETRIC_PHYSICAL` vs `WEB`).
- **Equipo 3 — Docs/QA:** validar el aislamiento de **`kakao_bi_ro`** (`permission denied` sobre `public.users` y `public.user_biometrics`), ejecutar la reconciliación **`REQ-QA-03` / `REQ-QA-11`** y archivar las métricas ML (`MAE 20.044`, `RMSE 27.801`, `MAPE 6.961%`) y capturas de Metabase.
