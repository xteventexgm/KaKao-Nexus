# Auditoría — BI/ML, Asistente IA & Ops/Cloud (`team-automation/`)

> **Responsable:** Equipo 2 — Auto 2  
> **Carpetas:** `team-automation/ops/`, `team-automation/bi-analytics/`, `team-automation/ai-assistant-svc/`  
> **Corte:** `2026-12-30` (`origin/main` `5e2556e`, PR #1, #4, #7, #11 y #12 integrados)  
> **Estado general:** `ops/` **~85 %** 🟢/🟡 • `bi-analytics/` **~75 %** 🟡 • `ai-assistant-svc/` **~10 %** 🔴

---

## 1. Fortalezas Comprobadas

- **`ops/` (PR #1, #4, #7 y #11):**
  - Stack Docker modular de **9 contenedores** (`postgres-timescale`, `redis`, `rabbitmq`, `otel-collector`, `tempo`, `loki`, `prometheus`, `grafana`, `metabase`) sobre red `kakao-nexus-net` con variables `${VAR}` limpias (GitGuardian y Gitleaks en verde).
  - Grafana `kakao-nexus-overview.json` **`v4`** (`18` paneles: queries `otelcol_*` sin sufijo `_total` corregidas + 5 paneles IoT nuevos en PR #11).
  - Scripts `backup.sh` y `restore-test.sh` listos en formato LF.
- **`bi-analytics/` (PR #12):**
  - Esquema estrella analítico completo (`01_init_analytics_star_schema.sql`): `dim_{date,site,product,customer}` (seudonimizado, cero PII), `fact_{sales,inventory_movements,inventory_snapshot,procurement_otif,crm_opportunities,biometric_events,iot_hourly}`, `demand_forecast_14d`, `ml_model_metrics`, `diagnostic_correlations` y `etl_runs`.
  - ETL `etl/run_etl.py`, vistas `03_kpi_and_drilldown_views.sql` y rol de solo lectura `04_readonly_metabase_role.sql` (`kakao_bi_ro`).
  - Modelo ML **`GradientBoostingRegressor` (`gbr-demand-v1`)** evaluado en `ml_model_metrics.json`: **`MAE = 20.044`**, **`RMSE = 27.801`**, **`MAPE = 6.961 %`** (supera baseline naive `7.457 %` y meta `< 15 %`).
  - Suite `tests/test_bi_ml.py` (`4/4` reportados).

---

## 2. Qué Falta y Qué Debe Mejorar (PRIORIDAD MÁXIMA DEL PROYECTO)

### A. `ai-assistant-svc/` — 🔴 BLOQUEANTE #1 DE TODO KAKAO NEXUS

| ID | Prioridad | Descripción | Acción Requerida / Criterio de Cierre |
|---|:---:|---|---|
| **IA-01** | **P0 (BLOQUEANTE)** | **0 % de código implementado:** solo existen `README.md`, `AI_ASSISTANT_GUIDE.md` y `PENDIENTES_Y_DEPENDENCIAS.md`. | Construir microservicio HTTP en puerto **`8001`** (`POST /chat`, `GET /health/live`, `GET /health/ready`) respondiendo **`{ answer, sources, data }`** en **`< 4,000 ms`** propagando `X-Trace-Id`. |
| **IA-02** | **P0 (BLOQUEANTE)** | **Adapter intercambiable `AiProvider`** | Implementar interfaz desacoplada seleccionable por variable `AI_PROVIDER=gemini\|openai\|ollama\|mock` (el modo `mock` permite pruebas deterministas en CI/QA sin API keys ni riesgo de cuota). |
| **IA-03** | **P0 (BLOQUEANTE)** | **Tool-Calling RBAC con JWT passthrough** | Consumir los 5 `/api/v1/ai-tools/{kpis,vault-status,quarantined-batches,forecast,biometric-alerts}` **reenviando exactamente el `Authorization: Bearer <jwt>` del usuario final** (cero credenciales admin). |
| **IA-04** | **P0 (BLOQUEANTE)** | **6 Controles obligatorios de gobernanza IA (`QA-08`)** | (1) Cero PII/biometría al LLM; (2) citas obligatorias `sources` (cero cifras inventadas); (3) honestidad cuando `hasData=false`; (4) filtro anti *prompt injection* + cero SQL generado por LLM; (5) caché Redis por ámbito/rol + log de `tokens_in`/`tokens_out`/`costo_estimado_usd`; (6) degradación controlada (`503`) verificada junto con el Circuit Breaker de Core. |
| **IA-05** | **P1** | **Dockerfile + OTel + Tests + Compose** | Imagen endurecida sin secretos unida a `kakao-nexus-net`, exportando OTLP hacia `http://otel-collector:4318` (`OTEL_SERVICE_NAME=kakao-nexus-ai-assistant`), y pruebas unitarias/seguridad listas para que Eq. 3 ejecute `QA-08`. |

### B. `bi-analytics/` — 🟡 Operacionalización en Vivo + Metabase (`:3001`)

| ID | Prioridad | Descripción | Acción Requerida / Criterio de Cierre |
|---|:---:|---|---|
| **BI-01** | **P0** | **ETL y ML aún sin ejecutar sobre BD integrada** | Correr `etl/run_etl.py` y `ml/train_forecast.py` con `ML_PERSIST_TO_DB=true` (y cargar correlaciones diagnósticas) contra PostgreSQL integrado con `public.*` seeded + `iot.*` poblado. Verificar `status='SUCCESS'` e `iot_tables_seen=true` en `analytics.etl_runs`. |
| **BI-02** | **P0** | **Rol `kakao_bi_ro` + Metabase (`:3001`) sin publicar** | Ejecutar `04_readonly_metabase_role.sql` y demostrar `permission denied` sobre `public.users` / `public.user_biometrics`. Construir en Metabase los **10 KPIs + 3 drill-downs** + panel predictivo (`MAE`/`RMSE`/`MAPE`). Guardar capturas y publicar **`NEXT_PUBLIC_METABASE_EMBED_URL`** para Web. |
| **BI-03** | **P1** | **Reconciliación SQL vs API Core (`REQ-QA-03` / `REQ-QA-11`)** | Comparar `analytics.v_kpis_by_site` vs `GET /api/v1/dashboard/kpis` por sede (`SEDE-MCH`, `SEDE-GYE`, `SEDE-UIO`) documentando cualquier diferencia de grano/ventana junto con Eq. 3. |

### C. `ops/` — 🟢/🟡 Despliegue Final, Retest Grafana `v4` y Restore Integrado

| ID | Prioridad | Descripción | Acción Requerida / Criterio de Cierre |
|---|:---:|---|---|
| **OPS-01** | **P0** | **Orquestador integrado y despliegue Cloud HTTPS** | Crear `docker-compose.yml` raíz (o profile unificado) y **`docker-compose.prod.yml`** integrando `ops` + `backend` + `web` + `emqx` + `iot-ingestion-svc` + `ai-assistant-svc` sobre `kakao-nexus-net` + reverse proxy **HTTPS** (Caddy/Nginx TLS `443` y MQTTS `8883` con Auto 1). Compartir URL pública definitiva para Web y APK Móvil. |
| **OPS-02** | **P1** | **Retest en vivo Grafana `v4` (`REQ-QA-10`)** | Verificar con Eq. 3 los `18` paneles de `kakao-nexus-overview.json` `v4` con tráfico real Core + IoT (confirmando que los 3 paneles `otelcol_*` antes vacíos ya muestran series y que los 5 paneles `kakao_nexus_iot_*` también reciben datos). |
| **OPS-03** | **P1** | **Backup/Restore integrado (`QA-10`) con 3 esquemas** | Ejecutar `scripts/backup.sh` y `scripts/restore-test.sh` sobre la BD integrada una vez poblados `public` + `iot` + **`analytics`** (documentando el aviso no bloqueante `continuous_agg` de TimescaleDB). |
| **OPS-04** | **P2** | **Escaneo Trivy en `metabase` / `otel` / servicios propios** | Adjuntar evidencia Trivy de las imágenes propias desplegadas en `prod.yml`. |

---

## 3. Criterio de Cierre de Auto 2

1. `ai-assistant-svc/` implementado, corriendo en `:8001` en `kakao-nexus-net`, con tests y **`QA-08` PASS** (incluyendo prueba negativa cross-sede / prompt injection y log de tokens/costos).
2. `analytics.*` poblado en vivo (`etl_runs = SUCCESS`), `kakao_bi_ro` validado y dashboards **Metabase (`:3001`)** con 3 drill-downs publicados y capturados.
3. `docker-compose.prod.yml` + URL **HTTPS** operativa + Grafana `v4` revalidado + `QA-10` con los 3 esquemas poblados.
