# Pendientes y Dependencias entre Equipos — Vista Auto 2 (`ops/` / BI / IA)

> **Alcance de este documento:** cubre **constancia del bloque Día 1–2 (28–29 Dic)** —incluyendo lo que ya se completó— y **únicamente el siguiente bloque Día 3–4 (30–31 Dic)**.  
> **Última revisión:** 29 de diciembre de 2026 (ramas revisadas: `origin/main` `f5d8e0e`, `origin/develop` `83f2b6f`, `origin/feat/ai-bi-ops-cortex`, `origin/feat/core-frontend-proposals` `11ad161`, `origin/docs/qa-kevin` `bee29d2`).

---

## Bloque Día 1–2 (28–29 Dic)

> *Meta del cronograma:* Estructura repo, Docker base, contratos API/MQTT congelados, prueba de huella física `bio-01`, BPMN AS-IS y C4 Contexto/Contenedores.

### Constancia de lo que se necesitaba y su estado actual

| Entregable | Responsable | Estado Actual (29 Dic) | Evidencia / Ubicación | Qué falta o dependencia |
|---|---|---|---|---|
| **Estructura del monorepo** | Base / Todos | ✅ Completado | `main` y `develop` (`83f2b6f`), CI `structure-check` + Gitleaks | Nada — disponible en todas las ramas |
| **Docker base + OpenTelemetry base** | **Equipo 2 / Auto 2** *(nosotros)* | ✅ Completado en `main` | PR #1 (`4ae03b1`) y PR #4 (`f5d8e0e`, `42d6b92`) en `origin/main`; endurecimiento sin defaults (GitGuardian) + Grafana `v3` en `feat/ai-bi-ops-cortex` | Pendiente PR/merge del ajuste actual y prueba integrada en vivo (`retest-ops-42d6b92.md`) |
| **Contratos API / MQTT congelados** | Equipo 1 (Core) | ✅ Completado en `main` | PR #2 en `origin/main` (`packages/contracts/`); ampliado a **63 rutas** + `alert.acknowledged` en `origin/feat/core-frontend-proposals` (`11ad161`) | Pendiente merge de `feat/core-frontend-proposals` (`11ad161`) → `main` |
| **Prueba de huella física `bio-01`** | Equipo 2 / Auto 1 | ❌ Pendiente | `team-automation/iot-biometric-device/` sigue solo con `.gitkeep` en todas las ramas | Auto 1 debe elegir Camino A (ESP32+UART) o Camino B (USB/Serial) y subir evidencia + payload `sha256:` (sin imágenes crudas) |
| **BPMN AS-IS** | Equipo 3 (Docs/QA) | ✅ Completado en `main` | PR #3 (`5f1727f`) en `origin/main`: `P1-boveda-biometria-as-is.bpmn` y `P2-abastecimiento-aprobacion-as-is.bpmn` validados en Bizagi | Nada — ya está en `main` |
| **C4 Contexto / Contenedores** | Equipo 3 (Docs/QA) | ✅ Completado en `main` | PR #3 (`5f1727f`) en `origin/main`: `c4-01-context`, `c4-02-containers`, `c4-03-components` y despliegue | Nada — ya está en `main` |

### Resumen de dependencias pendientes del Día 1–2
- **De Equipo 1 (Core) / Líder:** mergear `feat/core-frontend-proposals` (`11ad161`) → `main` (y definir si se sincroniza o retira `origin/develop`, que sigue en `83f2b6f`).
- **De Equipo 2 / Auto 1:** entregar la primera prueba real del lector de huella física `bio-01`.

---

## Bloque Día 3–4 (30–31 Dic)

> *Meta del cronograma:* ERP/SCM/CRM/Workflow + concurrencia/idempotencia/Outbox, ingesta IoT + TimescaleDB + 4 reglas dinámicas, Digital Twin 2D, Metabase BI y BPMN TO-BE.

### 1. Qué nos toca hacer a nosotros (Equipo 2 / Auto 2)

| Tarea Auto 2 | Carpeta | Estado | Detalle |
|---|---|---|---|
| **Alineación `ops/` con Core `11ad161` y QA (`REQ-QA-09/10`)** | `team-automation/ops/` | ✅ Config lista | Variables obligatorias en Compose sin defaults embebidos (GitGuardian), `prometheus.yml` OTLP sin doble scrape, Grafana `v3` (`13` paneles incl. `http_server_*` p95/RPS) y docs actualizados |
| **Sesión conjunta `ops/` + `backend` (`retest-ops-42d6b92.md`)** | `team-automation/ops/` | ⏳ Por hacer | Ejecutar protocolo QA/Ops con `backend` (`11ad161`) unido a `kakao-nexus-net` y evidenciar venta `201` + rechazo `403` con `trace_id` en Tempo, Loki, Prometheus y Grafana |
| **Esquema estrella `analytics.*`** | `team-automation/bi-analytics/` | ⏳ Por hacer | Crear DDL alineado con `team-docs-qa/data-model/esquemas-iot-analytics.md` (`dim_date`, `dim_site`, `dim_product`, `dim_customer`, `fact_sales`, `fact_inventory_movements`, `fact_procurement_otif`, `fact_biometric_events`, `fact_iot_hourly`) |
| **Pipeline ETL/ELT reproducible** | `team-automation/bi-analytics/` | ⏳ Por hacer | Script SQL + Python idempotente en solo lectura sobre `public.*` (y lectura condicional de `iot.telemetry_climate` mientras Auto 1 la entrega), escribiendo únicamente en `analytics.*` |
| **Dashboard Metabase BI (≥ 3 drill-downs)** | `team-automation/bi-analytics/` + `ops` | ⏳ Por hacer | Conectar Metabase (`:3001`) a `analytics.*` con los 3 drill-downs, reconciliar los **10 KPIs** (`REQ-QA-03`, `catalogo-kpi.md`) y publicar `NEXT_PUBLIC_METABASE_EMBED_URL` para Web |
| **Backup/Restore integrado (`REQ-QA-14` / `QA-10`)** | `team-automation/ops/` | ⏳ Por hacer | Ejecutar `scripts/backup.sh` y `scripts/restore-test.sh` sobre la BD migrada/seeded en stack integrado (vigilar advertencia no bloqueante `continuous_agg` de TimescaleDB) |

### 2. Qué necesitamos de los otros grupos para cerrar Día 3–4

#### De Equipo 1 — Core Software (`Dev 1` Backend + `Dev 2` Web/Móvil)
- **Backend (`11ad161` en `origin/feat/core-frontend-proposals`):** incluye Dockerfile `node:24-alpine` sin `npm` global (`H-08`), limpieza GitGuardian en Compose/`.env.example`, `KPI-01` sin datos (`AMBAR`+`note`), `KPI-06` filtrado a `ORDEN_COMPRA`, métricas OTLP `http_server_*` y logs `201`/`403` en `res.on('finish')`. **Necesitamos:**
  - Merge de `11ad161` → `main` para ejecutar la sesión integrada `retest-ops-42d6b92.md` y el ETL sobre la rama principal.
  - Confirmar con líder/QA la política de **`H-05`** (`REQUIRE_RECEPTION_DOCUMENT`: `false` vs `true` en demo).
- **Web (`7ccef7a`) y Móvil (`d2111b4`):** ya están en `main`. **Necesitamos:**
  - Corrección de **`H-02`** en Web (`dashboard-view.tsx`: distinguir *"Sin datos"* cuando `hasData === false`).
  - Remediación de **`H-08`** (`npm audit` de `web` y `mobile`).
  - Respetar contratos de `NEXT_PUBLIC_METABASE_EMBED_URL` (`:3001`) y `ai-assistant-svc:8001` (`{ answer, sources, data }` `< 4 s`).

#### De Equipo 2 — Auto 1 (`IoT / Biometría / EMQX`)
- **Ingesta IoT + TimescaleDB (`iot.*`) + 4 reglas dinámicas (`R-CLIM-01`, `R-BIO-02`, `R-BIO-03`, `R-OPS-04`):** sigue sin ramas ni código (solo `.gitkeep`). **Necesitamos:**
  - Hypertables en el esquema `iot`: **`iot.telemetry_climate`** (`ts`, `device_id`, `site_id`, `warehouse_id`, `temperature_c`, `humidity_pct`), `iot.telemetry_door_stock`, `iot.biometric_events` e `iot.iot_dead_letter`.
  - Conexión de `emqx` e `iot-ingestion-svc` a `kakao-nexus-net` y exportación OTLP hacia `otel-collector:4318` (o `/metrics` opcional).
  - Datos de excursión climática/puerta para poblar **`fact_iot_hourly`** y el **Drill-down 2** de Metabase.
  - Suscripción a `rules.updated` en RabbitMQ (`kakao.events`), `x-internal-api-key` y dedup por `message_id` (`REQ-QA-08`).

#### De Equipo 3 — Arquitectura, Docs, BPMN & QA (`origin/main` + `bee29d2`)
- **BPMN TO-BE:** ✅ ya mergeado en `origin/main` (`5f1727f`).
- **Decisiones KPI pendientes (`catalogo-kpi.md`):** aprobar junto con el líder las definiciones finales de `KPI-01` (ventana/estados), `KPI-03` (conteo físico vs proxy merma), `KPI-04` (cuarentena vs merma), `KPI-05` (grano recepción vs OC), `KPI-06` (filtro OC, ya aplicado en `11ad161`), `KPI-08` (inventario promedio/anual), `KPI-09` (reglas dinámicas) y `KPI-10` (universo biométrico) **antes de congelar `analytics.*`**.
- **Seguridad y retests:** reescaneo Trivy de la nueva imagen `node:24-alpine` (`11ad161`) y ejecución conjunta de `retest-ops-42d6b92.md`.
