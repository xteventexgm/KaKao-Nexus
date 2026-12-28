# Evidencia de Pruebas — Backend Core (`team-core/backend`)

> Ejecutado el 28 de diciembre de 2026 sobre PostgreSQL 18 + TimescaleDB 2.32.3, Redis 7 y RabbitMQ 3.13.

## 1. Compilación y Contratos
- `@kakao-nexus/contracts`: `npm run build` → `exit 0`
- `@kakao-nexus/backend`: `npm run build` (`nest build`) → `exit 0`
- OpenAPI 3.1 exportado en `packages/contracts/openapi.json` → `exit 0`

## 2. Pruebas Unitarias (Jest) — `5/5` suites, `15/15` tests PASSED
- `test/unit/contracts.spec.ts` — Esquemas Zod MQTT (`.strict()` + rechazo de imágenes crudas), clima, puerta/tolva, WS y RabbitMQ.
- `test/unit/guards.spec.ts` — `AuditorReadOnlyGuard`, `RolesGuard`, `SiteScopeGuard` (`SEDE-UIO → SEDE-MCH` → `403`), `InternalApiKeyGuard`.
- `test/unit/approvals-sod.spec.ts` — Bloqueo SoD (`requestedBy === decidedBy` → `403`) y cascada a OC en firma biométrica.
- `test/unit/circuit-breaker.spec.ts` — Estados `CLOSED → OPEN → CLOSED`.
- `test/unit/documents.spec.ts` — Validación MIME, límite 5 MB y hash SHA-256 determinista.

## 3. Pruebas de Integración (Supertest + PG 18 + Redis reales) — `1/1` suite, `6/6` tests PASSED
| Caso de Prueba | Resultado | Tiempo |
|---|---|---|
| Concurrencia `FOR UPDATE` (`20` compras simultáneas sobre `stock = 5` → `5` HTTP `201`, `15` HTTP `409`, `finalStock = 0`) | **PASS** | 397 ms |
| Idempotencia (`Idempotency-Key` replay HTTP `200`, `x-idempotency-replayed: true`, `1` movimiento kardex, payload distinto `409`) | **PASS** | 98 ms |
| Cuarentena IoT (`R-CLIM-01` → lote `CUARENTENA_CALIDAD`, venta `409`, `reorder_suggestion` creada) | **PASS** | 47 ms |
| Firma biométrica (`R-BIO-03` + SoD → `APR-2027-0042` `BIOMETRIC_PHYSICAL`, `OC-2027-0042` `APROBADA`) | **PASS** | 28 ms |
| Autorización negativa (`403` + `audit_logs`: cross-sede, `AUDITOR` POST, auto-aprobación SoD, AI Tool cross-sede) | **PASS** | 42 ms |
| Documentos SHA-256 (`201` PNG, `400` EXE) + AI Proxy degradación controlada (`503`, `fallback: true`) + 10 KPIs | **PASS** | 101 ms |

## 4. Evidencia de Rendimiento SQL
Ver [`backend-explain-analyze.md`](./backend-explain-analyze.md) (índice parcial `idx_outbox_events_pending`, `customers_site_id_segment_idx` y `audit_logs`).
