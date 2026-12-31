# Auditoría — Backend & Contratos (`team-core/backend/`, `packages/contracts/`)

> **Responsable:** Equipo 1 — Dev 1 (Backend & Datos)  
> **Corte:** `2026-12-30` (`origin/main` `5e2556e`)  
> **Estado general:** **~92 %** 🟢/🟡 (la capa más madura del repositorio)

---

## 1. Fortalezas Comprobadas

- **Arquitectura modular completa:** 14 módulos NestJS 11 (`auth`, `sites`, `crm`, `erp`, `scm`, `approvals`, `alerts`, `documents`, `audit`, `iot-bridge`, `ai-proxy`, `rules`, `chaos`, `health`) y **63 rutas** documentadas en `packages/contracts/openapi.json`.
- **Cierre de propuestas de Web/Móvil (PR #6):**
  - `AlertsModule` persistente (`GET /api/v1/alerts`, `PATCH /api/v1/alerts/:id/acknowledge` + evento WS/SSE `alert.acknowledged`).
  - `PublicBatchesController` (`@Public()` `GET /api/v1/public/batches/:qr`, sin precios ni costos).
  - `PATCH /api/v1/crm/opportunities/:id` y `GET /api/v1/documents`.
  - Migración `20261229000000_add_user_push_tokens` + `ExpoPushService` (`POST/DELETE /api/v1/users/me/push-token`).
  - `exposedHeaders` CORS (`X-Idempotency-Replayed`, `X-Trace-Id`, `X-Content-SHA256`).
- **Trazabilidad y seguridad verificadas por QA:**
  - `H-07` corregido y revalidado (`TraceIdMiddleware` antes de `APP_GUARD`, 8/8 rechazos `403` correlacionados en `audit_logs`, Tempo y Loki).
  - `H-06` liberación de cuarentena verificada 12/12 PASS (SoD incluida).
  - `QA-04` k6 concurrencia verificada: 30 VUs → exactas 5 ventas (`201`) + 25 conflictos (`409`), stock final `0`, `p95 = 358.02 ms`.
  - `H-08` Docker Alpine: imagen `node:24-alpine` sin `npm`/`npx`/`yarn` global (Trivy **`512 → 16`**, reducción 96,88 %, `0` críticos).
  - OpenTelemetry exporta trazas, métricas (`http_server_*`) y logs por OTLP HTTP `:4318`.
  - Reporte de pruebas del módulo: `23/23` unitarias y `8/8` integración.

---

## 2. Bugs Reales y Brechas Detectadas en Código (`5e2556e`)

| ID | Prioridad | Archivo / Líneas | Hallazgo Exacto | Impacto | Corrección Recomendada |
|---|:---:|---|---|---|---|
| **BE-01** | **P1 (Bug)** | `team-core/backend/src/modules/iot-bridge/iot-bridge.service.ts` `L394–L448` (`handleOperationalAlert`) | Guarda `iot_alert` y `reorder_suggestion` en BD y audita, pero **NO deduplica por `message_id` en Redis** y **NO emite `WS_EVENT_NAMES.ALERT_TRIGGERED` a `RealtimeGateway`**. | Los eventos `R-OPS-04` (`DOOR_OPEN_EXCEEDED`, `HOPPER_LOW`) pueden duplicarse ante reintentos y **no aparecen en vivo** en Digital Twin Web ni Alertas Móvil sin recargar. | Replicar el lock `SET iot:dedup:operational:${payload.message_id} 1 EX 86400 NX` de `handleQuarantine` y agregar `this.realtimeGateway.emitEvent({ event: WS_EVENT_NAMES.ALERT_TRIGGERED, ... })` (alineado con `AlertTriggeredEventSchema`). |
| **BE-02** | **P1 (Bug/Consistencia)** | `team-core/backend/src/modules/iot-bridge/iot-bridge.service.ts` `L478–L482` (`getAiKpis`) | Filtra `status: { not: 'ANULADA' }`, **NO excluye `'COMPENSADA'`**, a diferencia de `dashboard.service.ts` (`L69`: `status: { notIn: ['ANULADA', 'COMPENSADA'] }`). | Tras ejecutar Chaos Outbox/DLQ, el Asistente IA reportará **ingresos y conteos de ventas distintos** a los del Centro Gerencial Web/Móvil. | Cambiar el filtro a `status: { notIn: ['ANULADA', 'COMPENSADA'] }` en `getAiKpis` y añadir test unitario de paridad con `DashboardService`. |
| **BE-03** | **P1 (Integración)** | `team-core/backend/src/modules/iot-bridge/iot-bridge.service.ts` `L542–L556` (`getAiForecast`) | Retorna `model_status: 'placeholder_until_bi_analytics_pipeline'`, sin consultar los resultados reales de `bi-analytics/` (`PR #12`). | El Asistente IA no podrá responder pronósticos ML reales (`MAE`, `RMSE`, `MAPE`, `stockout_risk_flag`) aunque el esquema `analytics` ya existe en `main`. | Leer por `$queryRaw` parametrizado (con `try/catch` seguro si la tabla no existe) desde `analytics.demand_forecast_14d` y `analytics.ml_model_metrics`. |
| **BE-04** | **P2 (Seguridad residual)** | `team-core/backend/Dockerfile` | Trivy detecta **3 altos** residuales (un mismo CVE en 3 paquetes `BusyBox` en Alpine `3.25.1`). | Riesgo residual reportado en `H-08` (sin ser bloqueante por sí solo). | Probar `apk upgrade --no-cache` en la etapa `runner` del Dockerfile y pedir reescaneo Trivy a QA. |
| **BE-05** | **P2 (Evidencia)** | `team-docs-qa/qa/evidence/backend-explain-analyze.md` | Planes `EXPLAIN ANALYZE` previos a la migración `20261229000000_add_user_push_tokens` y `AlertsModule`. | Entregable #5 requiere trazabilidad SQL vigente al candidato final. | Confirmar vigencia o re-capturar `EXPLAIN ANALYZE` sobre las consultas críticas (`GET /erp/kardex`, `POST /erp/sales`, `GET /alerts`). |

---

## 3. Pendientes de Coordinación con Otros Equipos

- **Con Líder (`H-05`):** aplicar la decisión final sobre `REQUIRE_RECEPTION_DOCUMENT` (`false` vs `true`) en la configuración del entorno de defensa.
- **Con Auto 1 (`QA-03`):** apoyar la verificación de `APR-2027-0042`, `R-BIO-02` (`dispatchBlocked = true`) y `R-OPS-04` (junto con `BE-01`).
- **Con Auto 2 (IA / Ops):** validar el handshake completo `POST /api/v1/ai/chat` ↔ `ai-assistant-svc:8001/chat` (`< 4 s`) y probar el Circuit Breaker real apagando `:8001`.
- **Con Equipo 3 (`H-08`):** mantener documentada la excepción justificada de `zod@3.24.2` en `packages/contracts` hasta migración coordinada post-defensa.

## 4. Criterio de Cierre de Backend

1. `BE-01`, `BE-02` y `BE-03` implementados con pruebas unitarias en Jest (`npm test` verde) y `npm run build` limpio.
2. Sin cambios incompatibles en `packages/contracts/openapi.json` (si se agrega algo, regenerar con `npm run openapi:export`).
3. Confirmación de despliegue integrado sobre `kakao-nexus-net` (`health/ready` = `200`, `postgres`/`redis`/`rabbitmq` `up`).
