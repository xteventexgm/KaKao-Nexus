# Pendientes y Dependencias entre Equipos — Vista Auto 2 (`ops/` / BI / IA)

> **Alcance de este documento:** cubre **constancia del bloque Día 1–2 (28–29 Dic)** —incluyendo lo que ya se completó— y **únicamente el siguiente bloque Día 3–4 (30–31 Dic)**.  
> **Última revisión:** 28 de diciembre de 2026 (sobre ramas `main`, `develop`, `feat/core-foundation`, `feat/core-complete` y `feat/ai-bi-ops-cortex`).

---

## Bloque Día 1–2 (28–29 Dic)

> *Meta del cronograma:* Estructura repo, Docker base, contratos API/MQTT congelados, prueba de huella física `bio-01`, BPMN AS-IS y C4 Contexto/Contenedores.

### Constancia de lo que se necesitaba y su estado actual

| Entregable | Responsable | Estado Actual | Evidencia / Ubicación | Qué falta o dependencia |
|---|---|---|---|---|
| **Estructura del monorepo** | Base / Todos | ✅ Completado | `main` y `develop` (`83f2b6f`), CI `structure-check` + Gitleaks | Nada — ya está disponible en todas las ramas |
| **Docker base + OpenTelemetry base** | **Equipo 2 / Auto 2** *(nosotros)* | ✅ Completado | `team-automation/ops/` en rama `feat/ai-bi-ops-cortex` (9 contenedores, esquemas `public`/`iot`/`analytics`, OTel + Prometheus + Loki + Tempo + Grafana + Metabase y scripts backup/restore) | Pendiente hacer PR/merge hacia `develop` cuando se integre el equipo |
| **Contratos API / MQTT congelados** | Equipo 1 (Core) | ✅ Hecho en rama *(por integrar)* | `origin/feat/core-complete` → `packages/contracts/` (`openapi.json`, esquemas Zod MQTT 5.0, eventos WS/RabbitMQ, `ai-tools`) | **Falta merge de `feat/core-complete` → `develop`** para consumirlos sin cambiar de rama |
| **Prueba de huella física `bio-01`** | Equipo 2 / Auto 1 | ❌ Pendiente | `team-automation/iot-biometric-device/` solo tiene `.gitkeep` en todas las ramas | Se necesita que Auto 1 elija Camino A (ESP32+UART) o Camino B (USB/Serial) y suba evidencia + payload `sha256:` (sin imágenes crudas) |
| **BPMN AS-IS** | Equipo 3 (Docs/QA) | ❌ Pendiente | `team-docs-qa/bpmn/` sin entregable aún en las ramas revisadas | Se necesita de Equipo 3 para alinear procesos con los dashboards e informes |
| **C4 Contexto / Contenedores** | Equipo 3 (Docs/QA) | ❌ Pendiente | `team-docs-qa/architecture/` sin diagramas C4 aún | Se necesita de Equipo 3 (puede usar `OPS_GUIDE.md` y `BACKEND_GUIDE.md` como insumo de contenedores) |

### Resumen de dependencias pendientes del Día 1–2 hacia otros equipos
- **De Equipo 1 (Core):** integrar (PR/merge) `feat/core-complete` → `develop` para disponer de `team-core/backend/` y `packages/contracts/` en la rama de integración diaria.
- **De Equipo 2 / Auto 1:** ejecutar y documentar la primera prueba real del lector de huella física `bio-01`.
- **De Equipo 3 (Docs/QA):** publicar BPMN AS-IS y diagramas C4 Contexto/Contenedores.

---

## Bloque Día 3–4 (30–31 Dic)

> *Meta del cronograma:* ERP/SCM/CRM/Workflow + concurrencia/idempotencia/Outbox, ingesta IoT + TimescaleDB + 4 reglas dinámicas, Digital Twin 2D, Metabase BI y BPMN TO-BE.

### 1. Qué nos toca hacer a nosotros (Equipo 2 / Auto 2)

| Tarea Auto 2 | Carpeta | Estado | Detalle |
|---|---|---|---|
| **Esquema estrella `analytics.*`** | `team-automation/bi-analytics/` | ⏳ Por hacer | Crear DDL de dimensiones (`dim_date`, `dim_site`, `dim_product`, `dim_customer`) y hechos (`fact_sales`, `fact_inventory_movements`, `fact_procurement_otif`, `fact_biometric_events`, `fact_iot_hourly`) |
| **Pipeline ETL/ELT reproducible** | `team-automation/bi-analytics/` | ⏳ Por hacer | Script SQL + Python idempotente que lea `public.*` (y `iot.telemetry_climate` de forma segura/condicional si aún no existe) y cargue `analytics.*` |
| **Dashboard Metabase BI (≥ 3 drill-downs)** | `team-automation/bi-analytics/` + `ops` | ⏳ Por hacer | Conectar Metabase (`:3001`) a `analytics.*` y construir los 3 drill-downs: (1) Comercial (sede → categoría/cliente → lote), (2) Calidad/IoT (merma → bóveda → excursión/puerta) y (3) Abastecimiento (OTIF → proveedor → OC) |
| **Ajustes de integración en `ops/`** | `team-automation/ops/` | ⏳ Por hacer | Conectar targets reales de `backend`, `iot-ingestion-svc` y futuros servicios en `prometheus/prometheus.yml` cuando se unan a `kakao-nexus-net` |

### 2. Qué necesitamos de los otros grupos para cerrar Día 3–4

#### De Equipo 1 — Core Software (`Dev 1` Backend + `Dev 2` Web/Móvil)
- **ERP / SCM / CRM / Workflow + concurrencia / idempotencia / Outbox:** ya se encuentra implementado en `origin/feat/core-complete` (`team-core/backend/`). **Necesitamos:**
  - Que se mergee `feat/core-complete` → `develop` para ejecutar migraciones Prisma + `seed.ts` sobre nuestro `kakao-postgres` (`:5432`) y probar el ETL con datos reales en `public.{sales_orders, sales_items, purchase_orders, receptions, inventory_stocks, stock_movements, approval_requests, iot_alerts, biometric_access_logs}`.
  - Configurar en el backend `OTEL_EXPORTER_OTLP_ENDPOINT=http://localhost:4318` (o `http://otel-collector:4318` en Docker) y `OTEL_SERVICE_NAME=kakao-nexus-backend` para ver las primeras trazas reales en Tempo/Grafana.
- **Digital Twin 2D (`team-core/web/`):** en progreso/pendiente por Dev 2. **Necesitamos** que consuma los eventos WebSocket/SSE definidos en `packages/contracts/` y valide que los puertos no choquen (`3000` Web, `3001` Metabase, `3002` Grafana).

#### De Equipo 2 — Auto 1 (`IoT / Biometría / EMQX`)
- **Ingesta IoT + TimescaleDB (`iot.*`) + 4 reglas dinámicas (`R-CLIM-01`, `R-BIO-02`, `R-BIO-03`, `R-OPS-04`):** actualmente sus carpetas solo tienen `.gitkeep`. **Necesitamos:**
  - La creación de las hypertables en el esquema `iot` que ya dejamos listo en `kakao-postgres`: en particular **`iot.telemetry_climate`** con las 6 columnas exactas que espera el backend (`ts`, `device_id`, `site_id`, `warehouse_id`, `temperature_c`, `humidity_pct`), además de `iot.telemetry_door_stock`, `iot.biometric_events` e `iot.iot_dead_letter`.
  - Que `emqx` e `iot-ingestion-svc` se conecten a la red Docker `kakao-nexus-net` y expongan métricas/trazas hacia `otel-collector:4318` (y puerto `/metrics` si aplica para Prometheus).
  - Datos de excursión climática / puerta abierta en `iot.*` para completar la correlación diagnóstica en **`fact_iot_hourly`** y el **Drill-down 2** de Metabase.
  - Que `iot-ingestion-svc` se suscriba a `rules.updated` en RabbitMQ (`kakao.events`) y llame a los endpoints internos de Core con `x-internal-api-key`.

#### De Equipo 3 — Arquitectura, Docs, BPMN & QA
- **BPMN TO-BE:** publicar el modelado TO-BE incorporando los flujos automatizados (cuarentena IoT, bloqueo/firma biométrica y reposición SCM) para asegurar coherencia con los indicadores del dashboard Metabase.
- **Validación de definiciones de KPIs y drill-downs:** confirmar fórmulas y metas (tabla de 10 KPIs de DOC-03) antes de cerrar las vistas de `analytics.*` y Metabase.
