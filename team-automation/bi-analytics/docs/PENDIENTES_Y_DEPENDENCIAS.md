# Pendientes y Dependencias — `team-automation/bi-analytics/`

> **Ámbito:** únicamente tareas y dependencias propias del flujo de **`team-automation/bi-analytics/`** (esquema estrella `analytics.*`, ETL/ELT, vistas KPI/drill-down, Metabase `:3001`, analítica diagnóstica y modelo predictivo 14 días).  
> **Última revisión:** 30 de diciembre de 2026 (`origin/main` `fe34eba`; PR #12 `5e2556e` mergeado; ETL, ML y aislamiento `kakao_bi_ro` verificados en vivo).

---

## Bloque de tareas completadas

| Requisito previo para BI/ML | Responsable | Estado | Día ejecutado | Evidencia / Ubicación |
|---|---|---|---|---|
| **Esquema vacío `analytics` en PostgreSQL 18** | Auto 2 (`ops/`) | ✅ Completado | 28 Dic 2026 | `init-schemas.sql` en `main` (PR #1, #11) |
| **Modelo fuente `public.*` congelado** | Equipo 1 (Core) | ✅ Completado | 28–29 Dic 2026 | `team-core/backend/prisma/schema.prisma` + `seed.ts` en `main` |
| **DDL fuente `iot.*` (hypertables)** | Equipo 2 (Auto 1) | ✅ Completado | 30 Dic 2026 | `team-automation/iot-ingestion-svc/sql/01_init_iot_hypertables.sql` en `main` (PR #8 y #9) |
| **Catálogo preliminar `esquemas-iot-analytics.md` y `catalogo-kpi.md`** | Equipo 3 (Docs/QA) | ✅ Completado | 29–30 Dic 2026 | `main` (`49d2373`, PR #10) |

---

## Bloque Día 3–4 (30–31 Dic)

> *Estado de actividades de `bi-analytics/` y dependencias restantes.* *(Al cierre de este bloque se moverán a `Bloque de tareas completadas`.)*

### 1. Actividades completadas vs faltantes de `bi-analytics/`

| Tarea `bi-analytics/` | Prioridad | Estado | Evidencia / Criterio de cierre |
|---|---|---|---|
| **Código base `bi-analytics/` en `main`** | Alta | ✅ Completado | PR #12 mergeado (`5e2556e`), `pytest` `4/4` en verde, checks GitGuardian/Gitleaks OK |
| **ETL en vivo (`etl/run_etl.py`)** | Alta | ✅ Completado (`public.*`) | `status = 'SUCCESS'` en `analytics.etl_runs` (`dim_date: 1095`, `fact_inventory_snapshot: 4`, `KPI-04: 31.25%`, `7` KPIs `SIN_DATOS`). *Re-ejecutar con `iot_tables_seen = true` cuando corra Auto 1* |
| **Persistencia ML en BD (`ML_PERSIST_TO_DB=true`)** | Alta | ✅ Completado | `gbr-demand-v1` guardado en `analytics.ml_model_metrics` (`MAE 20.044`, `RMSE 27.801`, `MAPE 6.961%`) y `24` filas en `analytics.demand_forecast_14d` |
| **Rol `kakao_bi_ro` + prueba de aislamiento** | Alta | ✅ Completado | `analytics.v_kpis_by_site` → `30` filas OK; `public.users` y `public.user_biometrics` → `ERROR: permission denied` |
| **Persistir `diagnostic_correlations.json` en BD** | Media | ⏳ Por hacer | Insertar las 3 filas por bóveda en `analytics.diagnostic_correlations` |
| **Publicar dashboard en Metabase (`:3001`)** | Alta | ⏳ Por hacer | Completar wizard en `:3001`, conectar `kakao_bi_ro` (solo `analytics`), crear tarjetas **10 KPIs + 3 drill-downs + ML**, tomar capturas y compartir **`NEXT_PUBLIC_METABASE_EMBED_URL`** |
| **Reconciliación SQL vs API Core (`REQ-QA-03`)** | Alta | ⏳ Por ejecutar | Comparar `analytics.v_kpis_by_site` vs `GET /api/v1/dashboard/kpis` por sede (`SEDE-MCH`, `SEDE-GYE`, `SEDE-UIO`) documentando diferencias de grano/ventana |

### 2. Dependencias de otros equipos requeridas por `bi-analytics/`

- **Líder del Proyecto:** aprobar definiciones finales de **`catalogo-kpi.md`** antes de congelar BI (`KPI-01`, `KPI-03`, `KPI-04`, `KPI-05`, `KPI-08`, `KPI-09`, `KPI-10`).
- **Equipo 1 — Core (`Dev 1` Backend + `Dev 2` Web):**
  - *Dev 1:* acordar si `GET /api/v1/ai-tools/forecast` leerá **`analytics.demand_forecast_14d`** y **`analytics.ml_model_metrics`** (ya persistidos en BD).
  - *Dev 2:* `H-02` visual ya implementado (`245158b`); consumir **`NEXT_PUBLIC_METABASE_EMBED_URL`** cuando publiquemos Metabase (`:3001`).
- **Equipo 2 — Auto 1 (`IoT / Biometría`):** poblar muestras en `iot.telemetry_climate`, `iot.telemetry_door_stock` e `iot.biometric_events` (incluida prueba física **`QA-03`** de `bio-01`) y re-correr `etl/run_etl.py` para llenar `fact_iot_hourly` y `fact_biometric_events`.
- **Equipo 3 — Docs/QA:** archivar la evidencia del aislamiento **`kakao_bi_ro`**, reconciliación **`REQ-QA-03` / `REQ-QA-11`**, métricas ML y capturas de Metabase.
