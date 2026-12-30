# Pendientes y Dependencias entre Equipos — Vista Auto 2 (`ops/` / BI / IA)

> **Alcance de este documento:** cubre **constancia del bloque Día 1–2 (28–29 Dic)** —incluyendo lo que ya se completó— y **únicamente el siguiente bloque Día 3–4 (30–31 Dic)**.  
> **Última revisión:** 29 de diciembre de 2026 (ramas revisadas: `origin/main` `d2111b4`, `origin/develop` `83f2b6f`, `origin/feat/ai-bi-ops-cortex`, `origin/feat/core-frontend-proposals` `159c724`, `origin/docs/qa-kevin` `82b4830`).

---

## Bloque Día 1–2 (28–29 Dic)

> *Meta del cronograma:* Estructura repo, Docker base, contratos API/MQTT congelados, prueba de huella física `bio-01`, BPMN AS-IS y C4 Contexto/Contenedores.

### Constancia de lo que se necesitaba y su estado actual

| Entregable | Responsable | Estado Actual (29 Dic) | Evidencia / Ubicación | Qué falta o dependencia |
|---|---|---|---|---|
| **Estructura del monorepo** | Base / Todos | ✅ Completado | `main` y `develop` (`83f2b6f`), CI `structure-check` + Gitleaks | Nada — disponible en todas las ramas |
| **Docker base + OpenTelemetry base** | **Equipo 2 / Auto 2** *(nosotros)* | ✅ Completado y en `main` | PR #1 mergeado en `origin/main` (`6f9b28b` → `4ae03b1`) + ajuste `REQ-QA-09/10` en `feat/ai-bi-ops-cortex` | Pendiente prueba integrada con `backend` (`159c724`) y merge de actualización |
| **Contratos API / MQTT congelados** | Equipo 1 (Core) | ✅ Completado en `main` | PR #2 mergeado en `origin/main` (`packages/contracts/`); ampliado a **63 rutas** + `alert.acknowledged` en `origin/feat/core-frontend-proposals` (`159c724`) | Pendiente merge de `feat/core-frontend-proposals` → `main` |
| **Prueba de huella física `bio-01`** | Equipo 2 / Auto 1 | ❌ Pendiente | `team-automation/iot-biometric-device/` sigue solo con `.gitkeep` en todas las ramas | Auto 1 debe elegir Camino A (ESP32+UART) o Camino B (USB/Serial) y subir evidencia + payload `sha256:` (sin imágenes crudas) |
| **BPMN AS-IS** | Equipo 3 (Docs/QA) | ✅ Hecho en rama *(por integrar)* | `origin/docs/qa-kevin` (`82b4830`): `P1-boveda-biometria-as-is.bpmn` y `P2-abastecimiento-aprobacion-as-is.bpmn` validados en Bizagi | Pendiente revisión/merge de `docs/qa-kevin` → `main` |
| **C4 Contexto / Contenedores** | Equipo 3 (Docs/QA) | ✅ Hecho en rama *(por integrar)* | `origin/docs/qa-kevin` (`82b4830`): `c4-01-context`, `c4-02-containers`, `c4-03-components` y diagrama de despliegue | Pendiente revisión/merge de `docs/qa-kevin` → `main` |

### Resumen de dependencias pendientes del Día 1–2
- **De Equipo 1 (Core) / Líder:** mergear `feat/core-frontend-proposals` (`159c724`) → `main` (y definir si se actualiza o retira `origin/develop`, que sigue en `83f2b6f`).
- **De Equipo 2 / Auto 1:** entregar la primera prueba real del lector de huella física `bio-01`.
- **De Equipo 3 (Docs/QA) / Líder:** mergear `docs/qa-kevin` (`82b4830`) → `main` para consolidar BPMN AS-IS y C4.

---

## Bloque Día 3–4 (30–31 Dic)

> *Meta del cronograma:* ERP/SCM/CRM/Workflow + concurrencia/idempotencia/Outbox, ingesta IoT + TimescaleDB + 4 reglas dinámicas, Digital Twin 2D, Metabase BI y BPMN TO-BE.

### 1. Qué nos toca hacer a nosotros (Equipo 2 / Auto 2)

| Tarea Auto 2 | Carpeta | Estado | Detalle |
|---|---|---|---|
| **Alineación `ops/` con Core `159c724` y QA (`REQ-QA-09/10`)** | `team-automation/ops/` | ✅ Config lista *(prueba integrada pendiente)* | `prometheus.yml` documenta OTLP push sin doble scrape, Grafana `version: 2` añade métricas `kakao_nexus_*`, `README.md` y `OPS_GUIDE.md` documentan arranque integrado 2 pasos + nota `QA-10` TimescaleDB |
| **Prueba integrada `ops/` + `backend` (`REQ-QA-09/10`)** | `team-automation/ops/` | ⏳ Por hacer | Levantar `backend` vía `docker-compose.ops-integration.yml` sobre `kakao-nexus-net` y capturar evidencia de venta demo + rechazo `403` con el mismo `trace_id` en Tempo, Loki, Prometheus y Grafana |
| **Esquema estrella `analytics.*`** | `team-automation/bi-analytics/` | ⏳ Por hacer | Crear DDL alineado con `team-docs-qa/data-model/esquemas-iot-analytics.md` (`dim_date`, `dim_site`, `dim_product`, `dim_customer`, `fact_sales`, `fact_inventory_movements`, `fact_procurement_otif`, `fact_biometric_events`, `fact_iot_hourly`) |
| **Pipeline ETL/ELT reproducible** | `team-automation/bi-analytics/` | ⏳ Por hacer | Script SQL + Python idempotente en solo lectura sobre `public.*` (y lectura condicional de `iot.telemetry_climate` mientras Auto 1 la entrega), escribiendo únicamente en `analytics.*` |
| **Dashboard Metabase BI (≥ 3 drill-downs)** | `team-automation/bi-analytics/` + `ops` | ⏳ Por hacer | Conectar Metabase (`:3001`) a `analytics.*` con los 3 drill-downs, reconciliar los **10 KPIs** (`REQ-QA-03`, respetando `hasData` y `denominator` de Core §7.4) y publicar `NEXT_PUBLIC_METABASE_EMBED_URL` para Web |
| **Backup/Restore integrado (`REQ-QA-14`)** | `team-automation/ops/` | ⏳ Por hacer | Ejecutar `scripts/backup.sh` y `scripts/restore-test.sh` sobre la BD migrada/seeded de Core para guardar evidencia propia de `ops/` (y vigilar la advertencia de `continuous_agg` reportada en `QA-10`) |

### 2. Qué necesitamos de los otros grupos para cerrar Día 3–4

#### De Equipo 1 — Core Software (`Dev 1` Backend + `Dev 2` Web/Móvil)
- **Backend ERP / SCM / CRM / Workflow + Outbox:** ya está en `main` (`d2111b4`) y actualizado en `origin/feat/core-frontend-proposals` (`159c724`, con `H-01..H-07`, `docker-compose.ops-integration.yml`, fixtures QA `QR-MCH-WEB-001` / `QR-MCH-QUAR-001` y OTLP completo). **Necesitamos:**
  - Merge de `159c724` → `main` para probar el ETL y la traza OTLP integrada desde la rama principal.
  - Confirmar con líder/QA la política de **`H-05`** (`REQUIRE_RECEPTION_DOCUMENT`: `false` por defecto vs `true` en demo).
- **Web (`7ccef7a`) y Móvil (`d2111b4`):** ya están en `main`. **Necesitamos:**
  - Corrección de **`H-02`** en Web (`dashboard-view.tsx` debe mostrar estado explícito *"Sin datos"* cuando `hasData === false` en lugar de `0 %` / `AMBAR`).
  - Plan de revisión de **`H-08`** (`npm audit` con alertas en `backend`, `web` y `mobile` detectadas por QA).
  - Respetar el contrato acordado para el futuro embebido de Metabase (`NEXT_PUBLIC_METABASE_EMBED_URL`) y `ai-assistant-svc:8001` (`{ answer, sources, data }` en `< 4 s`).

#### De Equipo 2 — Auto 1 (`IoT / Biometría / EMQX`)
- **Ingesta IoT + TimescaleDB (`iot.*`) + 4 reglas dinámicas (`R-CLIM-01`, `R-BIO-02`, `R-BIO-03`, `R-OPS-04`):** sin ramas ni código aún (solo `.gitkeep`). **Necesitamos:**
  - Creación de las hypertables en el esquema `iot` (ya preparado por `ops/postgres/init-schemas.sql`): en especial **`iot.telemetry_climate`** (`ts`, `device_id`, `site_id`, `warehouse_id`, `temperature_c`, `humidity_pct`), además de `iot.telemetry_door_stock`, `iot.biometric_events` e `iot.iot_dead_letter`.
  - Conexión de `emqx` e `iot-ingestion-svc` a la red Docker `kakao-nexus-net` y exportación de telemetría hacia `otel-collector:4318` (o `/metrics` opcional si no usan OTLP).
  - Datos de excursión climática / puerta abierta en `iot.*` para poblar **`fact_iot_hourly`** y completar el **Drill-down 2** de Metabase.
  - Suscripción a `rules.updated` en RabbitMQ (`kakao.events`) y uso de `x-internal-api-key` + deduplicación por `message_id` (`REQ-QA-08`).

#### De Equipo 3 — Arquitectura, Docs, BPMN & QA
- **BPMN TO-BE:** ya modelado y validado en Bizagi en `origin/docs/qa-kevin` (`82b4830`: `P1-boveda-biometria-to-be.bpmn` y `P2-abastecimiento-aprobacion-to-be.bpmn`). **Necesitamos** su merge a `main` y confirmación final de las fórmulas/metas de los **10 KPIs** (`REQ-QA-03` / `esquemas-iot-analytics.md`) antes de congelar las vistas `analytics.*`.
- **Retest independiente:** ejecutar `retest-core-159c724.md` (y luego coordinar el retest conjunto de **`REQ-QA-09/10`** en cuanto levantemos `backend` + `ops/` integrados).
