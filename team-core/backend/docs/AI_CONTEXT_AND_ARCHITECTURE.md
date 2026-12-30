# Contexto Profundo para IAs y Desarrolladores — Backend KAKAO NEXUS

> **Objetivo:** Este archivo es la referencia **100% exacta y sin ambigüedades** del backend (`team-core/backend`) y los contratos compartidos (`packages/contracts`). Está escrito para que cualquier compañero —**o su asistente de IA**— entienda **por qué existe cada archivo**, las invariantes de seguridad y negocio, la convención exacta de nombres (`camelCase` vs `snake_case`), los enums reales, los IDs del seed y cómo integrarse sin errores `400`/`403`.

## 0. Qué Archivos Pasarle a tu IA (Prompt-Ready)

Cuando trabajes con una IA en Frontend Web, Móvil, IoT, BI/IA o QA, adjúntale o dile que lea estos 4 archivos en orden:

1. `team-core/backend/docs/BACKEND_GUIDE.md` — resumen ejecutivo (qué tiene, qué recibe, qué da, cómo funciona).
2. `team-core/backend/docs/AI_CONTEXT_AND_ARCHITECTURE.md` *(este archivo)* — diseño interno, por qué de cada decisión, DTOs exactos, enums y playbooks.
3. `packages/contracts/openapi.json` — especificación OpenAPI exacta de las 56 rutas REST.
4. `team-core/backend/prisma/schema.prisma` — modelo de datos `public`, relaciones, enums e índices.

*(Y si estás en Equipo 2 / IoT, añade `packages/contracts/src/` para usar los esquemas Zod `.strict()` directamente).*

---

## 1. Regla Crítica de Nombres (`camelCase` vs `snake_case`) — Evita Errores `400`

Esta es la trampa #1 al generar código con IA. Respeta esta tabla al pie de la letra:

| Superficie | Convención | Ejemplos exactos | Por qué |
|---|---|---|---|
| **Bodies JSON REST externos** (`auth`, `crm`, `erp`, `scm`, `approvals`, `rules`, `chaos`, `ai`) | **`camelCase`** | `siteId`, `warehouseId`, `batchId`, `customerId`, `supplierId`, `productId`, `qtyOrdered`, `unitCost`, `expectedDate`, `verificationMethod`, `decisionNote`, `paramsJson`, `templateHash`, `employeeCode`, `deviceId`, `qtyDelta` | Convención nativa de NestJS DTOs (`class-validator`) y Prisma Client |
| **Query params en `GET`** (`audit/logs`, `erp/kardex`, `dashboard/*`, `ai-tools/*`) | **`snake_case`** | `site_id`, `warehouse_id`, `batch_id`, `entity_type`, `trace_id`, `action`, `limit`, `offset` | Estándar REST/SQL (`SiteScopeGuard` además inspecciona `site`, `site_id` y `siteId` por seguridad) |
| **Endpoints internos IoT** (`POST /api/v1/internal/*`) y **MQTT 5.0** | **`snake_case`** | `message_id`, `device_id`, `site_id`, `warehouse_id`, `employee_code`, `template_hash`, `approval_id`, `temperature_c`, `humidity_pct`, `consecutive_failures`, `alert_kind`, `door_open_seconds`, `hopper_level_pct`, `replayed` | Alineación literal con el payload de `bio-01` y contratos en DOC-03 |
| **Eventos WebSocket / SSE** | **`snake_case`** | `site_id`, `warehouse_id`, `device_id`, `alert_id`, `rule_code`, `approval_id`, `verification_method`, `dispatch_blocked`, `is_late` | Contratos compartidos en `packages/contracts/src/events/ws-events.schema.ts` |
| **Envelopes RabbitMQ y `source` de `ai-tools`** | **`snake_case`** | `event_id`, `event_type`, `occurred_at`, `trace_id`, `site_id`, `aggregate_type`, `aggregate_id`, `site_scope`, `generated_at` | Estandarización multi-lenguaje (Node.js + Python) |
| **Respuestas de error HTTP** | Mixto estándar NestJS + `trace_id` | `statusCode`, `error`, `message`, `path`, `trace_id`, `timestamp` (+ `fallback`, `reason`, `circuitState`, `cachedKpis` en `503` de IA) | Compatibilidad NestJS + trazabilidad OTel/Loki |

> **Importante:** `ValidationPipe` se ejecuta con `whitelist: true` y `forbidNonWhitelisted: true`, y todos los esquemas Zod de `@kakao-nexus/contracts` usan `.strict()`. **Enviar un campo de más o con casing equivocado devuelve `400 Bad Request`.**

---

## 2. Mapa Archivo por Archivo y "Por Qué Existe Cada Pieza"

### 2.1 Contratos Compartidos (`packages/contracts/src/`)

| Archivo | Qué hace | Por qué existe / Invariante |
|---|---|---|
| `mqtt/topics.ts` | Constantes `MQTT_QOS` (`STATUS=0`, `CLIMATE=1`, `DOOR=1`, `STOCK=1`, `CMD=1`, `BIOMETRIC=2`), regex de validación y `buildMqttTopic()` | Evita strings sueltos en tópicos `aureakakao/{sede}/{tipo}/{device_id}/{canal}` y asegura que EMQX ACL, simuladores e ingesta coincidan siempre |
| `mqtt/biometric.schema.ts` | Schema Zod `.strict()` para `bio-01` con regex `^sha256:[a-f0-9]{64}$` y `.superRefine()` | **Regla de Oro Biométrica:** rechaza cualquier payload con imagen cruda o sin `employee_code`/`template_hash` en `FINGERPRINT_MATCH` o sin `approval_id` en `APPROVAL_SIGN` |
| `mqtt/climate.schema.ts` | Schema Zod `.strict()` para `env-01..03` | Impone rangos físicos válidos (`T` en `[-10, 60] °C`, `HR` en `[0, 100]%`) desde el contrato |
| `mqtt/door-stock.schema.ts` | Schema Zod `.strict()` para `door-01..02` y `stock-01` | Unifica eventos `DOOR_OPEN`, `DOOR_CLOSE`, `HOPPER_LEVEL` |
| `mqtt/status-cmd.schema.ts` | Schemas LWT `status` (`online/offline`) y comandos `cmd` | Contratos para detección de desconexión abrupta (LWT) y control remoto de `bio-01` |
| `events/ws-events.schema.ts` | Discriminated union Zod (`WsEventSchema`) de 5 eventos | Garantiza consistencia entre backend NestJS, Digital Twin Web y App Móvil |
| `events/rabbitmq-events.schema.ts` | `RABBITMQ_EVENT_TYPES` + `RabbitMqEnvelopeSchema` | Envelope común para trazabilidad (`trace_id`) entre Node.js y consumidores externos |
| `internal/iot-bridge.schema.ts` | Schemas Zod `.strict()` de los 4 endpoints internos `R-CLIM-01..R-OPS-04` | El backend valida con el mismo contrato que usa `iot-ingestion-svc` |
| `internal/ai-tools.schema.ts` | `AiToolSourceSchema` + factory `createAiToolResponseSchema` | Fuerza que toda respuesta de Tool-Calling incluya `source` verificable (cero alucinación numérica) |

### 2.2 Bootstrap, Configuración y Persistencia (`team-core/backend/`)

| Archivo | Qué hace | Por qué existe / Invariante |
|---|---|---|
| `Dockerfile` | Multi-stage `node:24-slim` (compila `contracts` + `backend`, `prisma generate`, corre como usuario `node`, `HEALTHCHECK` `/api/v1/health/live`) | Imagen mínima, reproducible, segura (no-root) y alineada con **Node.js 24 LTS** aunque el dev use Node 26 localmente |
| `.nvmrc` | Contiene `24` | Señal estándar para `nvm`/`fnm` |
| `docker-compose.dev.yml` | PG 18 + TimescaleDB (montado en **`/var/lib/postgresql`**), Redis 7, RabbitMQ 3.13 con puertos parametrizados (`POSTGRES_PORT`, etc.) | Permite levantar dependencias backend aisladas sin pisar el `docker-compose.yml` raíz (reservado para Auto 2) ni chocar con otros contenedores locales |
| `prisma/init-schemas.sql` | Habilita `timescaledb` y `pgcrypto`; crea esquemas `iot` y `analytics` | Evita que Prisma toque tablas de Auto 1 (`iot.*`) o Auto 2 (`analytics.*`) — **cero drift en migraciones** |
| `prisma/migrations/20261228000000_init/migration.sql` | DDL base + `chk_inventory_qty_non_negative`, `chk_purchase_order_total_non_negative`, `chk_approval_sod` y `idx_outbox_events_pending` | Segunda barrera de integridad **a nivel PostgreSQL**: aunque alguien salte el código NestJS, la BD impide stock negativo, totales negativos y auto-aprobación |
| `prisma/seed.ts` | Seed idempotente (`upsert`) de 3 sedes, 5 bóvedas, 7 usuarios, 7 dispositivos, 4 reglas, productos, lote demo stock `=5` y `APR-2027-0042` | Cualquiera clona, corre `npm run seed` y tiene el mismo escenario de defensa |
| `src/instrumentation.ts` | Inicializa `@opentelemetry/sdk-node` con auto-instrumentaciones solo si existe `OTEL_EXPORTER_OTLP_ENDPOINT` y `NODE_ENV !== 'test'` | Importado en la **línea 1 de `src/main.ts`** para instrumentar HTTP/PG/Redis/AMQP antes de que NestJS los cargue |
| `src/main.ts` | Helmet, CORS por lista blanca (`ALLOWED_ORIGINS`), prefijo `/api/v1`, `ValidationPipe` estricto, Pino logger y Swagger en `/api/docs` | Hardening OWASP y contrato OpenAPI desde el arranque |
| `src/app.module.ts` | Registra `ConfigModule`, `LoggerModule` (Pino JSON con `redact`), `ThrottlerModule` (120 req/min), infra, los 13 módulos y `APP_GUARD`/`APP_INTERCEPTOR`/`APP_FILTER` | Centraliza la cadena de seguridad para que **ningún endpoint nuevo quede desprotegido por olvido** (solo `@Public()` lo omite) |
| `src/config/env.schema.ts` & `env.service.ts` | Valida env vars con Zod al arranque (`NODE_ENV`, `DATABASE_URL`, `JWT_SECRET`, `AI_ASSISTANT_URL`, `AI_TIMEOUT_MS`, `UPLOAD_DIR`, etc.) | *Fail-fast*: el backend no arranca con configuración corrupta; si `OIDC_ISSUER_URL` contiene el placeholder `auth.example.com`, lo ignora limpiamente |
| `src/infra/prisma/prisma.service.ts` | Singleton `PrismaClient` (esquema `public`) + `checkHealth()` (`SELECT 1`) | Un único pool de conexiones; no falla fatalmente el boot si Postgres tarda unos segundos en estar listo |
| `src/infra/redis/redis.service.ts` | Cliente `ioredis` con `lazyConnect: true`, `enableOfflineQueue: false` | Si Redis cae temporalmente, el backend no se cuelga esperando en cola infinita (degradación controlada) |
| `src/infra/rabbitmq/rabbitmq.service.ts` | Conexión `amqplib` con `ConfirmChannel` y limpieza en `error`/`close` | Permite reconexión limpia tras reinicio de RabbitMQ |
| `src/infra/rabbitmq/outbox.worker.ts` | Polling cada `2 s` (desactivado en `NODE_ENV=test`), `SELECT ... FOR UPDATE SKIP LOCKED`, publica a exchange topic `kakao.events` propagando `x-trace-id` | **Transactional Outbox Pattern:** garantiza que ningún evento se pierda si RabbitMQ cae durante una venta y evita duplicados si hubiera múltiples réplicas |
| `src/infra/rabbitmq/invoice.consumer.ts` | Escucha `erp.invoice.queue`; emite factura `FAC-*` o ante fallo reintenta 3 veces → `erp.invoice.dlq` → compensación ACID (devuelve stock bajo `FOR UPDATE`, inserta `COMPENSACION`, marca venta `COMPENSADA`) | Demuestra consistencia eventual y recuperación real ante fallos parciales |

### 2.3 Transversales de Seguridad (`src/common/`)

Orden exacto de ejecución por request (configurado en `app.module.ts`):
1. **`ThrottlerGuard`**: protege contra abuso (120 req/60 s por defecto; pendiente opcional: migrar storage a Redis si se escala horizontalmente).
2. **`JwtAuthGuard`**: omite solo rutas `@Public()`. Primero intenta JWT local (`HS256`, `JWT_SECRET`); si falla y `OIDC_ISSUER_URL` está activo, verifica contra JWKS remoto (`jose`).
3. **`AuditorReadOnlyGuard`**: si `user.role === 'AUDITOR'` y método es `POST | PUT | PATCH | DELETE`, lanza `403`. Garantía global de solo lectura.
4. **`RolesGuard`**: valida `@Roles(...)`. Si no hay decorador, permite cualquier usuario autenticado.
5. **`SiteScopeGuard`**: si el usuario no está en `GLOBAL_SCOPE_ROLES` (`SUPER_ADMIN`, `GERENTE_GENERAL`, `AUDITOR`), compara `user.siteId` contra `query.site`, `query.site_id`, `query.siteId`, `params.siteId`, `body.siteId`, `body.site_id`. Si difiere → `403`.
6. **`InternalApiKeyGuard`**: usado explícitamente en `IotInternalController` (`@Public()` + `@UseGuards(InternalApiKeyGuard)`). Compara `x-internal-api-key` con `crypto.timingSafeEqual` (protege contra *timing attacks*).
7. **`TraceIdInterceptor`**: reutiliza `X-Trace-Id` entrante o crea UUID, lo inyecta en `req.traceId` (para logs Pino, `audit_logs` y `outbox_events`) y lo devuelve en el header HTTP.
8. **`AllExceptionsFilter`**: formatea errores en JSON consistente con `trace_id`, **preserva campos estructurados extra** (ej. `fallback`, `reason`, `circuitState`, `cachedKpis` en `503` de IA) y registra de forma asíncrona todo **`403`** en `audit_logs` (`action: 'ACCESS_DENIED'`).
9. **`IdempotencyService`**: hash SHA-256 de JSON canónico (claves ordenadas) + lock Redis `SET idemp:<endpoint>:<key> 1 NX EX 30` + persistencia `idempotency_keys` **dentro de la misma transacción ACID** del negocio.

### 2.4 Los 13 Módulos de Negocio (`src/modules/`)

- **`auth`**: `bcrypt` (cost 10) para passwords; `refreshToken` lleva claim `type: 'refresh'` para impedir que un access token se use en `/auth/refresh`; `/users/:id/biometric` nunca expone `templateHash` en `GET /users` ni `GET /users/me`.
- **`sites`**: lista sedes/bóvedas filtradas por rol; `PATCH /warehouses/:id/unblock-dispatch` limpia `dispatchBlocked`, `blockedReason`, `blockedAt` y audita antes/después.
- **`crm`**: `/customers/:id/360` agrega en una respuesta `opportunities`, `interactions`, `salesOrders` (con `invoice`) y `documents`; `/alerts` detecta segmento `RIESGO` o sin órdenes en 30 días.
- **`erp`**:
  - `GET /erp/batches/:qr` lee `iot.telemetry_climate` con `$queryRaw` parametrizado dentro de `try/catch` (si Auto 1 aún no crea la tabla, retorna `climateHistory: []` sin romper la API).
  - `POST /erp/sales` ordena items por `${warehouseId}:${batchId}` para **prevenir deadlocks**, bloquea fila con `FOR UPDATE`, valida `batch.status === 'DISPONIBLE'`, `!warehouse.dispatchBlocked` y stock suficiente, descuenta, inserta `stock_movements`, `sales_orders`, `customers.lastOrderAt`, 2 `outbox_events`, `idempotency_keys` y `audit_logs` en **una única transacción**.
  - `POST /erp/inventory/adjustments` calcula `% merma = |qtyDelta| / currentQty * 100`. Si supera **`5%`**, **no** descuenta stock: crea `ApprovalRequest` (`AJUSTE_MERMA`).
- **`scm`**:
  - `POST /scm/purchase-orders` calcula `totalAmount` en servidor (no confía en totales del cliente). Si **`> USD 2,000`**, nace `PENDIENTE_APROBACION` y crea `ApprovalRequest` (`ORDEN_COMPRA`) en la misma transacción.
  - `POST /scm/receptions` exige OC `APROBADA` o `RECIBIDA_PARCIAL`, verifica `documentId` si se envía, suma `qtyReceived`, calcula `isOnTime` vs `expectedDate` y `isComplete` (base del KPI **OTIF**), actualiza `inventory_stocks` y kardex (`ENTRADA_COMPRA`).
- **`approvals`**: `applyDecision()` centraliza decisiones web/móvil y biométrica; impide re-decidir (`409`), impide auto-aprobación (`403` + `CHECK` en BD), y en cascada actualiza `purchase_orders` (`APROBADA`/`RECHAZADA`) o libera lotes de `CUARENTENA_CALIDAD` a `DISPONIBLE`.
- **`documents`**: guarda archivos en `UPLOAD_DIR` con nombre saneado `${uuid}-${safeName}`, solo permite `image/jpeg`, `image/png`, `application/pdf` hasta `5 MB`, calcula `sha256Hash` y en descarga devuelve header `X-Content-SHA256`.
- **`audit`**: solo expone `GET /audit/logs` (no existen rutas `POST`/`PUT`/`PATCH`/`DELETE` — inmutabilidad por diseño).
- **`iot-bridge`**:
  - `IotBridgeService` valida con Zod `.strict()` los 4 payloads internos (`R-CLIM-01..R-OPS-04`).
  - `handleBiometricAccess` es idempotente por `message_id` (`unique`), lee el umbral `maxDenied` dinámicamente desde `iot_alert_rules` (`R-BIO-02`, default `3`), bloquea `dispatchBlocked = true` y emite WS `biometric.event`.
  - `handleBiometricSign` verifica `template_hash` con `timingSafeEqual`, exige rol `GERENTE_GENERAL` o `GERENTE_SEDE`, reutiliza `ApprovalsService.approveByBiometric()` (SoD garantizada) y emite WS `approval.updated`.
  - `RealtimeGateway` autentica JWT en handshake Socket.IO (`/realtime`), une a sala `global` o `site:<id>`, y expone `asSseStream()` filtrado por sede para `GET /api/v1/realtime/stream`.
  - `DashboardService` calcula los **10 KPIs** (cacheados en Redis 15 s) y los **3 drill-downs** (`sales`, `shrinkage`, `procurement`).
- **`ai-proxy`**: `CircuitBreakerService` (`CLOSED → OPEN → HALF_OPEN`, umbral 3 fallos, cooldown 30 s) + `fetch(..., { signal: AbortSignal.timeout(AI_TIMEOUT_MS) })` reenviando el `Authorization` del usuario y `X-Trace-Id`.
- **`rules`**: `PATCH /rules/:code` actualiza `iot_alert_rules`, audita before/after e inserta `rules.updated` en `outbox_events` para recarga en caliente.
- **`chaos`**: exclusivo `SUPER_ADMIN`. Permite disparar en vivo `concurrency-test` (`20 → 5/15`), `idempotency-test`, `outbox-failure`, `toggle-ai-circuit` y `reset-demo`.
- **`health`**: `live` (sin tocar BD) y `ready` (verifica PG + Redis + RabbitMQ reales; `503` si alguno cae).

---

## 3. Catálogo Exacto de Enums Prisma (Literales Exactos)

```text
Role:                SUPER_ADMIN | GERENTE_GENERAL | GERENTE_SEDE | OPERADOR_BODEGA | VENDEDOR_CRM | AUDITOR
CustomerType:        B2B | B2C
CustomerSegment:     ORO | PLATA | RIESGO
OpportunityStage:    PROSPECTO | CALIFICACION | PROPUESTA | NEGOCIACION | GANADA | PERDIDA
BatchStatus:         DISPONIBLE | CUARENTENA_CALIDAD | BLOQUEADO
StockMovementType:   ENTRADA_COMPRA | SALIDA_VENTA | AJUSTE_MERMA | COMPENSACION | LIBERACION_CUARENTENA
SalesOrderStatus:    CONFIRMADA | FACTURADA | COMPENSADA | ANULADA
PurchaseOrderStatus: BORRADOR | PENDIENTE_APROBACION | APROBADA | RECHAZADA | RECIBIDA_PARCIAL | RECIBIDA_TOTAL
ReorderStatus:       SUGERIDA | CONVERTIDA_OC | DESCARTADA
ApprovalType:        ORDEN_COMPRA | AJUSTE_MERMA | LIBERACION_CUARENTENA
ApprovalStatus:      PENDIENTE | APROBADA | RECHAZADA
VerificationMethod:  WEB | MOBILE | BIOMETRIC_PHYSICAL
OutboxStatus:        PENDING | PROCESSED | FAILED | DLQ
AlertSeverity:       CRITICA | ALTA | MEDIA | INFO
AlertStatus:         ACTIVA | RECONOCIDA | RESUELTA
BiometricEventType:  FINGERPRINT_MATCH | FINGERPRINT_DENIED | TAMPER
BiometricMode:       ACCESS | APPROVAL_SIGN
```

---

## 4. IDs y Datos Semilla Fijos (`prisma/seed.ts`)

| Tipo | IDs / Códigos exactos | Detalle |
|---|---|---|
| **Sedes** | `SEDE-MCH`, `SEDE-GYE`, `SEDE-UIO` | Machala (Matriz), Guayaquil (Planta), Quito (Distribución) |
| **Bóvedas** | `BOD-MCH-A`, `BOD-MCH-B`, `BOD-GYE-PT`, `BOD-GYE-TL`, `BOD-UIO-BQ` | A/B en MCH, Producto Terminado y Tolva en GYE, Boutique en UIO |
| **Dispositivos** | `bio-01` (físico), `env-01`, `env-02`, `env-03`, `door-01`, `door-02`, `stock-01` | `bio-01` / `env-01` / `door-01` en `BOD-MCH-A`; `env-02` en `BOD-GYE-PT`; `stock-01` en `BOD-GYE-TL`; `env-03` / `door-02` en `BOD-UIO-BQ` |
| **Reglas dinámicas** | `R-CLIM-01`, `R-BIO-02`, `R-BIO-03`, `R-OPS-04` | Defaults: `22 °C / 65% HR / 2 seguidas / pico 25 °C`; `3 fallos / 120 s`; `mode=APPROVAL_SIGN / SoD`; `puerta 120 s / tolva 20%` |
| **Productos** | `CAC-ARR-001`, `CAC-COB-070`, `CAC-NIB-001`, `CAC-BAR-075` | Cacao Arriba, Cobertura 70%, Nibs, Barra 75% |
| **Lotes QR** | `QR-DEMO-CONC-001` (`BOD-MCH-A`, **`qty=5`**), `QR-GYE-COB-001` (`BOD-GYE-PT`, `qty=120`) | `QR-DEMO-CONC-001` es el lote oficial de Chaos/k6 |
| **Cliente / Proveedor** | `CLI-B2B-001` (`SEDE-MCH`, `ORO`) • `PROV-ORO-001` | Usados en pruebas y Chaos |
| **OC + Aprobación** | `OC-2027-0042` (`USD 4,800`, `PENDIENTE_APROBACION`) • `APR-2027-0042` (`PENDIENTE`) | Creadas por `gerente.mch@aureakakao.ec` (no puede auto-aprobarla) |
| **Biometría demo** | `EMP-GER-001` (vinculado a `gerencia@aureakakao.ec`, `bio-01`) | `template_hash = "sha256:" + sha256("AUREA-BIO01-EMP-GER-001-DEMO-TEMPLATE")` |
| **Password demo** | `KakaoNexusDemo2026!` (override con `SEED_DEMO_PASSWORD`) | Para los 7 usuarios de `seed.ts` |

---

## 5. Contratos Exactos de DTOs y Query Params (Referencia Rápida)

| Endpoint | Body DTO o Query Params exactos (`*` = obligatorio) |
|---|---|
| `POST /auth/login` | `email*` (email), `password*` (min 6) |
| `POST /auth/refresh` | `refreshToken*` (min 10) |
| `POST /users/:id/biometric` | `employeeCode*` (3..64), `templateHash*` (`^sha256:[a-f0-9]{64}$`), `deviceId` |
| `POST /crm/customers` | `siteId*`, `code*`, `name*`, `customerType*` (`B2B\|B2C`), `taxId`, `email`, `phone`, `segment` |
| `POST /crm/leads` | `siteId*`, `fullName*`, `company`, `email`, `phone`, `source`, `notes` |
| `POST /crm/opportunities` | `customerId*`, `title*`, `expectedValueUsd*`, `stage`, `probabilityPct` (0..100), `expectedCloseDate` |
| `POST /erp/products` | `sku*`, `name*`, `category*`, `unitCostUsd*`, `unitPriceUsd*`, `unit`, `minStockQty` |
| `POST /erp/batches` | `productId*`, `qrCode*`, `originFarm*`, `harvestDate*` (ISO date), `expiryDate` |
| `POST /erp/sales` | Header `Idempotency-Key*` • Body: `siteId*`, `customerId*`, `items*`: `[{ warehouseId*, batchId*, qty* (>0) }]` |
| `POST /erp/inventory/adjustments` | `warehouseId*`, `batchId*`, `qtyDelta*` (!=0), `reason*` |
| `GET /erp/kardex` | Query: `warehouse_id`, `batch_id`, `limit` (1..200), `offset` |
| `POST /scm/suppliers` | `code*`, `name*`, `taxId`, `email`, `phone`, `leadTimeDays` |
| `POST /scm/purchase-orders` | Header `Idempotency-Key*` • Body: `siteId*`, `supplierId*`, `items*`: `[{ productId*, qtyOrdered*, unitCost* }]`, `expectedDate`, `notes` |
| `POST /scm/receptions` | `purchaseOrderId*`, `documentId`, `notes`, `items*`: `[{ purchaseItemId*, warehouseId*, qtyReceived*, batchId }]` |
| `GET /approvals` | Query: `status` (`ApprovalStatus`) |
| `POST /approvals/:id/decide` | `decision*` (`APROBADA\|RECHAZADA`), `verificationMethod` (`WEB\|MOBILE`), `decisionNote` |
| `POST /documents/upload` | `multipart/form-data`: `file*` (JPEG/PNG/PDF, ≤5 MB), `siteId`, `entityType`, `entityId` |
| `GET /audit/logs` | Query: `site_id`, `action`, `entity_type`, `trace_id`, `limit`, `offset` |
| `PATCH /rules/:code` | `paramsJson` (object), `isActive` (boolean), `description` |
| `GET /dashboard/*` & `GET /ai-tools/*` | Query: `site_id` (opcional solo para roles globales; si un rol de sede envía otra sede → `403`) |
| `POST /ai/chat` | `question*` (2..1000 chars) |
| `POST /chaos/outbox-failure` | `enabled*` (boolean) |
| `POST /chaos/toggle-ai-circuit` | `state*` (`CLOSED\|OPEN\|HALF_OPEN`) |

---

## 6. Playbooks Copy-Paste por Sub-Equipo

### 6.1 Dev 2 — Web (Next.js 16) y Móvil (Expo SDK 57)

**Cliente HTTP base (TypeScript):**
```ts
const API_URL = process.env.NEXT_PUBLIC_API_URL ?? process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:4000/api/v1';

export async function apiFetch<T>(
  path: string,
  options: RequestInit & { token?: string; idempotencyKey?: string } = {},
): Promise<T> {
  const { token, idempotencyKey, headers, ...rest } = options;
  const res = await fetch(`${API_URL}${path}`, {
    ...rest,
    headers: {
      ...(rest.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {}),
      'X-Trace-Id': crypto.randomUUID(),
      ...headers,
    },
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    // En POST /ai/chat, res.status === 503 trae { fallback: true, reason, circuitState, cachedKpis }
    throw { status: res.status, ...data };
  }
  return data as T;
}
```

**Conexión WebSocket Socket.IO (Digital Twin 2D / Alertas / Aprobaciones en vivo):**
```ts
import { io } from 'socket.io-client';

const socket = io('http://localhost:4000/realtime', {
  auth: { token: accessToken }, // obligatorio; sin JWT el backend desconecta inmediatamente
  transports: ['websocket'],
});

socket.on('telemetry.updated', (evt) => console.log('Clima:', evt));
socket.on('device.status', (evt) => console.log('LWT:', evt));
socket.on('alert.triggered', (evt) => console.log('Alerta:', evt));
socket.on('biometric.event', (evt) => console.log('Huella:', evt));
socket.on('approval.updated', (evt) => console.log('Aprobación en vivo:', evt));
```

**Mapeo de botones del Chaos Simulator (`/chaos`):**
- "20 compras simultáneas (stock 5)" → `POST /api/v1/chaos/concurrency-test`
- "Reintentar misma Idempotency-Key" → `POST /api/v1/chaos/idempotency-test`
- "Simular fallo facturación DLQ" → `POST /api/v1/chaos/outbox-failure` `{ "enabled": true }`
- "Abrir/Cerrar circuito IA" → `POST /api/v1/chaos/toggle-ai-circuit` `{ "state": "OPEN" | "CLOSED" }`
- "Reset Demo (1 clic)" → `POST /api/v1/chaos/reset-demo`

### 6.2 Auto 1 — IoT / Biometría `bio-01` / EMQX / `iot-ingestion-svc`

**DDL mínimo esperado por el backend en esquema `iot` (TimescaleDB):**
```sql
CREATE TABLE IF NOT EXISTS iot.telemetry_climate (
  ts            TIMESTAMPTZ      NOT NULL,
  device_id     TEXT             NOT NULL,
  site_id       TEXT             NOT NULL,
  warehouse_id  TEXT             NOT NULL,
  temperature_c DOUBLE PRECISION NOT NULL,
  humidity_pct  DOUBLE PRECISION NOT NULL
);
SELECT create_hypertable('iot.telemetry_climate', 'ts', if_not_exists => TRUE);
```
> El backend lee exactamente esas 6 columnas en `GET /erp/batches/:qr` y `GET /dashboard/kpis` (KPI-09).

**Cómo llamar al backend desde `iot-ingestion-svc`:**
- Header obligatorio en todos: `x-internal-api-key: <INTERNAL_API_KEY>` (en local: `dev-internal-api-key-kakao-nexus-local`).
- Excursión térmica (`R-CLIM-01`) → `POST /api/v1/internal/iot/quarantine`
- Acceso físico (`R-BIO-02`) → `POST /api/v1/internal/biometric/access`
- Firma física (`R-BIO-03`) → `POST /api/v1/internal/approvals/biometric-sign`
- Puerta/tolva (`R-OPS-04`) → `POST /api/v1/internal/iot/operational-alert`
- Empujar telemetría/LWT al Digital Twin → `POST /api/v1/internal/iot/telemetry-push`
- **Recarga en caliente de reglas:** suscribirse en RabbitMQ exchange `kakao.events` (type `topic`) al routing key **`rules.updated`**.

### 6.3 Auto 2 — BI (Metabase) / ML / `ai-assistant-svc` / DevOps

- **Contrato que debe exponer `ai-assistant-svc`:**
  - `POST ${AI_ASSISTANT_URL}/chat` (default `http://localhost:8001/chat`)
  - Recibe JSON: `{ "question": "...", "site_id": "SEDE-MCH" | null, "role": "GERENTE_SEDE" }`
  - Recibe headers: `Authorization: Bearer <jwt-del-usuario>` y `X-Trace-Id`.
  - **Regla de seguridad:** `ai-assistant-svc` **siempre** reenvía ese mismo `Authorization` cuando llama a:
    - `GET /api/v1/ai-tools/kpis`
    - `GET /api/v1/ai-tools/vault-status`
    - `GET /api/v1/ai-tools/quarantined-batches`
    - `GET /api/v1/ai-tools/forecast`
    - `GET /api/v1/ai-tools/biometric-alerts`
  - Así el RBAC y el aislamiento de sede se aplican **en el backend**, nunca solo en el system prompt.
  - Timeout estricto del proxy: `4,000 ms` (`AI_TIMEOUT_MS`).
- **ETL hacia esquema `analytics.*`:** leer las tablas `public.{sales_orders,sales_items,purchase_orders,receptions,inventory_stocks,stock_movements,approval_requests,iot_alerts,biometric_access_logs}` + `iot.telemetry_climate`.
- **OpenTelemetry:** definir `OTEL_EXPORTER_OTLP_ENDPOINT=http://otel-collector:4318` (el SDK agrega `/v1/traces` automáticamente) y `OTEL_SERVICE_NAME=kakao-nexus-backend`.
- **Docker build (desde raíz del monorepo):** `docker build -f team-core/backend/Dockerfile -t kakao-nexus-backend .`

### 6.4 Eq. 3 — Arquitectura / BPMN / QA / k6 / Playwright

- **Pruebas ya incluidas y verificadas (`exit 0`):**
  - Unitarias: `npm --prefix team-core/backend test` (`5/5` suites, `15/15` tests).
  - Integración real: `npm --prefix team-core/backend run test:integration` (`6/6` tests — requiere contenedores `kakao-dev-*` levantados y env cargado).
- **Evidencias ya guardadas en el repo:**
  - `team-docs-qa/qa/evidence/backend-explain-analyze.md`
  - `team-docs-qa/qa/evidence/backend-test-results.md`
- **Para tu script k6 de concurrencia (30 VUs, stock = 5):**
  1. Llamar `POST /api/v1/chaos/reset-demo` como `admin@aureakakao.ec`.
  2. Disparar 30 VUs en paralelo contra `POST /api/v1/erp/sales` (cada VU con su propio `Idempotency-Key` UUID) sobre `QR-DEMO-CONC-001` en `BOD-MCH-A`.
  3. Validar: exactas `5` HTTP `201`, `25` HTTP `409` y stock final `= 0`.
- **Matriz rápida de pruebas negativas (`403` + `audit_logs`):**
  - `gerente.uio` → `GET /api/v1/sites/SEDE-MCH/warehouses` (`403`)
  - `gerente.uio` → `GET /api/v1/ai-tools/kpis?site_id=SEDE-MCH` (`403`)
  - `auditor` → `POST /api/v1/documents/upload` (`403`)
  - `gerente.mch` → `POST /api/v1/approvals/APR-2027-0042/decide` (`403` SoD)
  - Confirmar filas `action = 'ACCESS_DENIED'` en `GET /api/v1/audit/logs` (como `auditor` o `admin`).

---

## 7. Actualizaciones de Integración (`feat/core-frontend-proposals`)

- **CORS `exposedHeaders`:** `main.ts` expone `X-Idempotency-Replayed`, `X-Trace-Id`, `X-Content-SHA256`. En `NODE_ENV !== 'production'` permite además `exp://`, `*.trycloudflare.com` y `*.ngrok-free.app`.
- **Nuevo módulo `alerts/`:** `GET /api/v1/alerts` (todos los roles, filtrado por sede) y `PATCH /api/v1/alerts/:id/acknowledge` (`SUPER_ADMIN`, `GERENTE_GENERAL`, `GERENTE_SEDE`, `OPERADOR_BODEGA`) → audita `ALERT_ACKNOWLEDGED` y emite WS `alert.acknowledged`.
- **QR público sin JWT:** `GET /api/v1/public/batches/:qr` (`@Public()`, cero datos financieros; incluye `climateSummary`).
- **CRM Pipeline editable:** `PATCH /api/v1/crm/opportunities/:id` (`camelCase`: `title`, `stage`, `expectedValueUsd`, `probabilityPct`, `expectedCloseDate`; audita before/after y valida sede).
- **Documentos listado:** `GET /api/v1/documents?site_id=&entity_type=&entity_id=&limit=&offset=`.
- **Push Notifications Expo (Decisión A — Incluido):** nueva migración inmutable `20261229000000_add_user_push_tokens` (`user_push_tokens`), `POST/DELETE /api/v1/users/me/push-token` (`{ token, platform: 'android'|'ios' }`) y `ExpoPushService` best-effort (timeout 3 s) llamado desde `OutboxWorker` en `iot.quarantine.triggered` e `iot.biometric.alert`.
- **Resoluciones QA Equipo 3 (Decisión B — `H-01..H-06`):**
  - `H-01/H-02/H-03`: `KPI-03`, `KPI-05`, `KPI-08`, `KPI-09`, `KPI-10` ahora exponen `hasData`, `denominator` y `note?` (sin inventar `98.8` ni `100` falsos), y `KPI-08` usa valor monetario de inventario.
  - `H-04`: `GET /erp/batches/:qr` y `GET /erp/kardex` bloquean cross-sede con `403`.
  - `H-05`: `REQUIRE_RECEPTION_DOCUMENT=false` por defecto (activable a `true` en `.env` para volver obligatorio `documentId` en `POST /scm/receptions`).
  - `H-06`: `POST /api/v1/erp/batches/:qr/request-release` (`{ reason }`) crea solicitud formal `LIBERACION_CUARENTENA`.
- **Cluster Docker de 4 Contenedores:** `team-core/backend/docker-compose.dev.yml` ahora incluye el servicio `backend` con `docker-entrypoint.sh` (ejecuta `prisma migrate deploy` + seed idempotente si `RUN_SEED_ON_BOOT=true` + `node dist/main.js`). Comando único: `docker compose --env-file team-core/backend/.env -f team-core/backend/docker-compose.dev.yml up -d --build`.
