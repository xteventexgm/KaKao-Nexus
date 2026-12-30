# Guía Completa del Backend — KAKAO NEXUS (`team-core/backend`)

> **Audiencia:** Dev 2 (Web Next.js 16 / Móvil Expo 57), Auto 1 (IoT / Biometría / EMQX), Auto 2 (BI / IA / DevOps) y Eq. 3 (Arquitectura / Docs / BPMN / QA).  
> **Fuente técnica exacta:** [`packages/contracts/openapi.json`](../../../packages/contracts/openapi.json) • Swagger UI en vivo: `http://localhost:4000/api/docs`  
> **Referencia profunda para IAs y desarrolladores:** [`AI_CONTEXT_AND_ARCHITECTURE.md`](./AI_CONTEXT_AND_ARCHITECTURE.md) (archivo por archivo, regla `camelCase`/`snake_case`, enums, DTOs, IDs seed y playbooks)  
> **Prefijo REST:** `/api/v1` • **Base URL local:** `http://localhost:4000/api/v1`

Esta guía responde de forma directa y práctica las 4 preguntas que todo el equipo necesita para integrarse sin adivinar: **qué tiene**, **qué recibe**, **qué da** y **cómo funciona por dentro**.

---

## 1. ¿Qué TIENE el Backend?

El backend está construido con **Node.js 24 LTS + NestJS 11 + TypeScript + Prisma 6.x + PostgreSQL 18 (TimescaleDB) + Redis 7 + RabbitMQ + Socket.IO/SSE + OpenTelemetry**.

### 1.1 Los 13 Módulos NestJS

| # | Módulo | Carpeta | Responsabilidad Principal |
|---|---|---|---|
| 1 | `auth` | `src/modules/auth/` | Login/refresh JWT local + validación OIDC/JWKS, perfil de usuario y enrolamiento de `template_hash` biométrico |
| 2 | `sites` | `src/modules/sites/` | Sedes (`SEDE-MCH`, `SEDE-GYE`, `SEDE-UIO`), bóvedas/bodegas y desbloqueo preventivo de despachos |
| 3 | `crm` | `src/modules/crm/` | Clientes B2B/B2C, vista CRM 360°, prospectos (`leads`), pipeline de oportunidades y alertas de clientes en riesgo |
| 4 | `erp` | `src/modules/erp/` | Productos, lotes QR, certificado finca-a-barra, ventas transaccionales (`FOR UPDATE` + `Idempotency-Key` + Outbox), ajustes/merma (`> 5%` → aprobación), kardex y facturas |
| 5 | `scm` | `src/modules/scm/` | Proveedores, órdenes de compra (`> USD 2,000` → aprobación SoD), recepciones con foto evidencia + cálculo OTIF y sugerencias de reposición |
| 6 | `approvals` | `src/modules/approvals/` | Bandeja de aprobaciones críticas con segregación de funciones estricta (`creador ≠ aprobador`) en código y BD |
| 7 | `documents` | `src/modules/documents/` | Carga/descarga de evidencias (`JPEG`, `PNG`, `PDF`, máx. `5 MB`) con hash `SHA-256` |
| 8 | `audit` | `src/modules/audit/` | Bitácora inmutable *append-only* de operaciones críticas, biometría, consultas IA y todos los `403` |
| 9 | `iot-bridge` | `src/modules/iot-bridge/` | 5 endpoints internos IoT/Biometría (`x-internal-api-key`), 5 `ai-tools` verificados, Gateway WebSocket/SSE y Dashboard de 10 KPIs + 3 drill-downs |
| 10 | `ai-proxy` | `src/modules/ai-proxy/` | Proxy seguro hacia `ai-assistant-svc` con timeout `4 s`, Circuit Breaker y degradación controlada `503` con caché Redis |
| 11 | `rules` | `src/modules/rules/` | CRUD de las 4 reglas dinámicas IoT (`R-CLIM-01..R-OPS-04`) con emisión de `rules.updated` en caliente |
| 12 | `chaos` | `src/modules/chaos/` | *Chaos & Defense Simulator* (5 endpoints exclusivos `SUPER_ADMIN`) para demostrar resiliencia y reiniciar datos demo |
| 13 | `health` | `src/modules/health/` | Probes `/health/live` (proceso) y `/health/ready` (PostgreSQL, Redis y RabbitMQ reales) |

### 1.2 Mapa Completo de las 56 Rutas REST (`/api/v1/*`)

| Dominio | Método | Ruta | Auth / Guard | Roles Permitidos | Alcance Sede |
|---|---|---|---|---|---|
| **Auth** | `POST` | `/auth/login` | Público | Todos | — |
| | `POST` | `/auth/refresh` | Público | Todos | — |
| | `GET` | `/users/me` | JWT | Cualquier usuario autenticado | Propia |
| | `GET` | `/users` | JWT | `SUPER_ADMIN`, `GERENTE_GENERAL`, `AUDITOR` | Global |
| | `POST` | `/users/:id/biometric` | JWT | `SUPER_ADMIN` | Global |
| **Sites** | `GET` | `/sites` | JWT | Todos | Filtrado por sede |
| | `GET` | `/sites/:siteId/warehouses` | JWT | Todos | Propia (global si rol global) |
| | `PATCH` | `/warehouses/:id/unblock-dispatch` | JWT | `GERENTE_GENERAL`, `SUPER_ADMIN` | Global |
| **CRM** | `GET` | `/crm/customers` | JWT | `VENDEDOR_CRM`, `GERENTE_SEDE`, `GERENTE_GENERAL`, `SUPER_ADMIN`, `AUDITOR` | Filtrado por sede |
| | `POST` | `/crm/customers` | JWT | `VENDEDOR_CRM`, `GERENTE_SEDE`, `GERENTE_GENERAL` | Propia (global si GG) |
| | `GET` | `/crm/customers/:id/360` | JWT | Roles CRM + `AUDITOR` | Propia (global si rol global) |
| | `GET` | `/crm/leads` | JWT | Roles CRM + `AUDITOR` | Filtrado por sede |
| | `POST` | `/crm/leads` | JWT | `VENDEDOR_CRM`, `GERENTE_SEDE`, `GERENTE_GENERAL` | Propia |
| | `GET` | `/crm/opportunities` | JWT | Roles CRM + `AUDITOR` | Filtrado por sede |
| | `POST` | `/crm/opportunities` | JWT | `VENDEDOR_CRM`, `GERENTE_SEDE`, `GERENTE_GENERAL` | Propia |
| | `GET` | `/crm/alerts` | JWT | Roles CRM + `AUDITOR` | Filtrado por sede |
| **ERP** | `GET` | `/erp/products` | JWT | Todos | Catálogo global |
| | `POST` | `/erp/products` | JWT | `SUPER_ADMIN`, `GERENTE_GENERAL`, `GERENTE_SEDE` | — |
| | `GET` | `/erp/batches` | JWT | Todos | Filtrado por sede |
| | `POST` | `/erp/batches` | JWT | `SUPER_ADMIN`, `GERENTE_GENERAL`, `GERENTE_SEDE`, `OPERADOR_BODEGA` | — |
| | `GET` | `/erp/batches/:qr` | JWT | Todos | Certificado QR + historial térmico |
| | `POST` | `/erp/sales` | JWT + `Idempotency-Key` | `VENDEDOR_CRM`, `GERENTE_SEDE`, `GERENTE_GENERAL`, `SUPER_ADMIN` | Propia |
| | `POST` | `/erp/inventory/adjustments` | JWT | `OPERADOR_BODEGA`, `GERENTE_SEDE`, `GERENTE_GENERAL`, `SUPER_ADMIN` | Propia |
| | `GET` | `/erp/kardex` | JWT | Todos | Filtrable por `warehouse_id` / `batch_id` |
| | `GET` | `/erp/sales` | JWT | `VENDEDOR_CRM`, `GERENTE_SEDE`, `GERENTE_GENERAL`, `SUPER_ADMIN`, `AUDITOR` | Filtrado por sede |
| | `GET` | `/erp/invoices` | JWT | `VENDEDOR_CRM`, `GERENTE_SEDE`, `GERENTE_GENERAL`, `SUPER_ADMIN`, `AUDITOR` | Filtrado por sede |
| **SCM** | `GET` | `/scm/suppliers` | JWT | `GERENTE_SEDE`, `GERENTE_GENERAL`, `SUPER_ADMIN`, `OPERADOR_BODEGA`, `AUDITOR` | Catálogo global |
| | `POST` | `/scm/suppliers` | JWT | `SUPER_ADMIN`, `GERENTE_GENERAL`, `GERENTE_SEDE` | — |
| | `GET` | `/scm/purchase-orders` | JWT | Roles SCM + `AUDITOR` | Filtrado por sede |
| | `POST` | `/scm/purchase-orders` | JWT + `Idempotency-Key` | `GERENTE_SEDE`, `GERENTE_GENERAL` | Propia |
| | `POST` | `/scm/receptions` | JWT | `OPERADOR_BODEGA`, `GERENTE_SEDE`, `GERENTE_GENERAL` | Propia |
| | `GET` | `/scm/reorder-suggestions` | JWT | Roles SCM + `AUDITOR` | Filtrado por sede |
| **Approvals** | `GET` | `/approvals` | JWT | `SUPER_ADMIN`, `GERENTE_GENERAL`, `GERENTE_SEDE`, `AUDITOR` | Filtrado por sede |
| | `GET` | `/approvals/:id` | JWT | `SUPER_ADMIN`, `GERENTE_GENERAL`, `GERENTE_SEDE`, `AUDITOR` | Propia (por ID o `APR-*`) |
| | `POST` | `/approvals/:id/decide` | JWT | `GERENTE_GENERAL`, `GERENTE_SEDE` | Propia + **SoD** |
| **Documents** | `POST` | `/documents/upload` | JWT | Autenticados (excepto `AUDITOR`) | Propia / indicada |
| | `GET` | `/documents/:id` | JWT | Autenticados | Propia (global si rol global) |
| | `GET` | `/documents/:id/download` | JWT | Autenticados | Propia (global si rol global) |
| **Audit** | `GET` | `/audit/logs` | JWT | `AUDITOR`, `SUPER_ADMIN` | Global (filtrable) |
| **Rules** | `GET` | `/rules` | JWT | `SUPER_ADMIN`, `GERENTE_GENERAL`, `GERENTE_SEDE`, `AUDITOR` | Global |
| | `PATCH` | `/rules/:code` | JWT | `SUPER_ADMIN`, `GERENTE_GENERAL` | Global |
| **Dashboard** | `GET` | `/dashboard/kpis` | JWT | `SUPER_ADMIN`, `GERENTE_GENERAL`, `GERENTE_SEDE`, `AUDITOR` | Propia o `site_id` (global) |
| | `GET` | `/dashboard/drilldown/sales` | JWT | Roles Dashboard | Propia o `site_id` |
| | `GET` | `/dashboard/drilldown/shrinkage` | JWT | Roles Dashboard | Propia o `site_id` |
| | `GET` | `/dashboard/drilldown/procurement` | JWT | Roles Dashboard | Propia o `site_id` |
| **AI Tools** | `GET` | `/ai-tools/kpis` | JWT usuario final | `SUPER_ADMIN`, `GERENTE_GENERAL`, `GERENTE_SEDE`, `AUDITOR` | Propia o `site_id` |
| | `GET` | `/ai-tools/vault-status` | JWT usuario final | Roles AI Tools | Propia o `site_id` |
| | `GET` | `/ai-tools/quarantined-batches` | JWT usuario final | Roles AI Tools | Propia o `site_id` |
| | `GET` | `/ai-tools/forecast` | JWT usuario final | Roles AI Tools | Propia o `site_id` |
| | `GET` | `/ai-tools/biometric-alerts` | JWT usuario final | Roles AI Tools | Propia o `site_id` |
| **AI Proxy** | `POST` | `/ai/chat` | JWT | `GERENTE_GENERAL`, `GERENTE_SEDE`, `SUPER_ADMIN` | Según JWT |
| **Internal IoT** | `POST` | `/internal/iot/quarantine` | `x-internal-api-key` | Servicio `iot-ingestion-svc` | Por payload |
| | `POST` | `/internal/biometric/access` | `x-internal-api-key` | Servicio `iot-ingestion-svc` | Por payload |
| | `POST` | `/internal/approvals/biometric-sign` | `x-internal-api-key` | Servicio `iot-ingestion-svc` | Por payload + **SoD** |
| | `POST` | `/internal/iot/operational-alert` | `x-internal-api-key` | Servicio `iot-ingestion-svc` | Por payload |
| | `POST` | `/internal/iot/telemetry-push` | `x-internal-api-key` | Servicio `iot-ingestion-svc` | Broadcast WS/SSE |
| **Realtime** | `GET` (SSE) | `/realtime/stream` | JWT | Autenticados | Filtrado por sede |
| **Chaos** | `POST` | `/chaos/concurrency-test` | JWT | `SUPER_ADMIN` | Demo `SEDE-MCH` |
| | `POST` | `/chaos/idempotency-test` | JWT | `SUPER_ADMIN` | Demo `SEDE-MCH` |
| | `POST` | `/chaos/outbox-failure` | JWT | `SUPER_ADMIN` | Global |
| | `POST` | `/chaos/toggle-ai-circuit` | JWT | `SUPER_ADMIN` | Global |
| | `POST` | `/chaos/reset-demo` | JWT | `SUPER_ADMIN` | Demo `SEDE-MCH` |
| **Health** | `GET` | `/health/live` | Público | Todos | — |
| | `GET` | `/health/ready` | Público | Todos | — |

> **WebSocket adicional:** Socket.IO en el namespace **`/realtime`** (`ws://localhost:4000/realtime`). Nota: las 56 rutas de arriba corresponden exactamente al conteo de `paths` en `openapi.json` (algunas rutas tienen `GET` y `POST` sobre el mismo path).

### 1.3 Base de Datos (PostgreSQL 18 + TimescaleDB — 3 Esquemas)

- **`public` (propiedad exclusiva de Equipo 1 / Prisma):**
  - Identidad: `sites`, `warehouses` (`dispatch_blocked`), `users`, `user_biometrics` (`employee_code` único, solo `template_hash`).
  - CRM: `customers`, `leads`, `opportunities`, `customer_interactions`.
  - ERP: `products`, `batches` (`qr_code` único), `inventory_stocks`, `stock_movements`, `sales_orders`, `sales_items`, `invoices`, `idempotency_keys`.
  - SCM: `suppliers`, `purchase_orders`, `purchase_items`, `receptions`, `reorder_suggestions`.
  - Workflow / Docs / Auditoría: `approval_rules`, `approval_requests`, `documents`, `audit_logs`.
  - Mensajería / IoT config: `outbox_events`, `iot_devices`, `iot_alert_rules`, `iot_alerts`, `biometric_access_logs`.
  - **Constraints e índices SQL críticos:**
    - `chk_inventory_qty_non_negative`: `CHECK (qty_on_hand >= 0)`
    - `chk_purchase_order_total_non_negative`: `CHECK (total_amount >= 0)`
    - `chk_approval_sod`: `CHECK (decided_by IS NULL OR requested_by <> decided_by)`
    - `idx_outbox_events_pending`: índice parcial en `outbox_events(created_at) WHERE processed_at IS NULL`
- **`iot` (reservado para Auto 1 — TimescaleDB):** hypertables (`iot.telemetry_climate`, etc.).
- **`analytics` (reservado para Auto 2 — BI / ML):** esquema estrella para Metabase y ML.

---

## 2. ¿Qué RECIBE el Backend?

### 2.1 Headers HTTP

| Header | Obligatorio en | Descripción |
|---|---|---|
| `Authorization: Bearer <jwt>` | Todas las rutas protegidas y `ai-tools` | JWT local (`HS256`) o token OIDC/JWKS si `OIDC_ISSUER_URL` está configurado |
| `Idempotency-Key: <uuid>` | `POST /erp/sales` y `POST /scm/purchase-orders` | Obligatorio; evita duplicar órdenes, kardex o facturas ante reintentos (`400` si falta) |
| `x-internal-api-key: <clave>` | `POST /api/v1/internal/*` | Clave compartida validada en tiempo constante (`timingSafeEqual`) |
| `X-Trace-Id: <id>` | Opcional (recomendado) | Si no se envía, el backend genera un UUID y lo devuelve en respuesta + logs + RabbitMQ |
| `Content-Type` | `POST` / `PATCH` | `application/json` (o `multipart/form-data` en `/documents/upload`) |

> **Validación estricta:** `ValidationPipe` tiene `whitelist: true` y `forbidNonWhitelisted: true`. Cualquier propiedad extra no definida en el DTO será rechazada con `400 Bad Request`.

### 2.2 Ejemplos JSON de Entrada (Copy-Paste)

**Login (`POST /api/v1/auth/login`):**
```json
{
  "email": "gerencia@aureakakao.ec",
  "password": "KakaoNexusDemo2026!"
}
```

**Enrolar huella (`POST /api/v1/users/:id/biometric`, solo `SUPER_ADMIN`):**
```json
{
  "employeeCode": "EMP-GER-001",
  "templateHash": "sha256:9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08",
  "deviceId": "bio-01"
}
```
> **Prohibido:** enviar imágenes base64 o templates biométricos crudos. Solo formato `^sha256:[a-f0-9]{64}$`.

**Venta ERP (`POST /api/v1/erp/sales`, header `Idempotency-Key`):**
```json
{
  "siteId": "SEDE-MCH",
  "customerId": "CLI-B2B-001",
  "items": [
    {
      "warehouseId": "BOD-MCH-A",
      "batchId": "QR-DEMO-CONC-001",
      "qty": 1
    }
  ]
}
```

**Ajuste / Merma (`POST /api/v1/erp/inventory/adjustments`):**
```json
{
  "warehouseId": "BOD-MCH-A",
  "batchId": "QR-DEMO-CONC-001",
  "qtyDelta": -2,
  "reason": "Merma por humedad detectada en inspección"
}
```

**Orden de Compra (`POST /api/v1/scm/purchase-orders`, header `Idempotency-Key`):**
```json
{
  "siteId": "SEDE-MCH",
  "supplierId": "<supplier-id>",
  "expectedDate": "2027-01-12",
  "notes": "Reposición lote cacao exportación",
  "items": [
    { "productId": "<product-id>", "qtyOrdered": 500, "unitCost": 4.8 }
  ]
}
```

**Recepción SCM (`POST /api/v1/scm/receptions`):**
```json
{
  "purchaseOrderId": "OC-2027-0042",
  "documentId": "<document-id-opcional>",
  "notes": "Recepción conforme en rampa",
  "items": [
    {
      "purchaseItemId": "<po-item-id>",
      "warehouseId": "BOD-MCH-A",
      "qtyReceived": 1000,
      "batchId": "QR-DEMO-CONC-001"
    }
  ]
}
```

**Decidir aprobación (`POST /api/v1/approvals/:id/decide`):**
```json
{
  "decision": "APROBADA",
  "verificationMethod": "WEB",
  "decisionNote": "Aprobado por gerencia"
}
```

**Subir evidencia (`POST /api/v1/documents/upload`, `multipart/form-data`):**
- Campos: `file` (`image/jpeg`, `image/png` o `application/pdf`, máx. `5 MB`), `siteId` (opcional), `entityType` (opcional), `entityId` (opcional).

**Actualizar regla dinámica (`PATCH /api/v1/rules/R-CLIM-01`):**
```json
{
  "paramsJson": { "tempMaxC": 19.0, "humidityMaxPct": 65.0, "consecutiveCount": 2, "peakTempC": 25.0 },
  "isActive": true
}
```

**Chat IA (`POST /api/v1/ai/chat`):**
```json
{
  "question": "¿Cuántos lotes están en cuarentena en mi sede?"
}
```

**Chaos Simulator (`POST /api/v1/chaos/outbox-failure` y `toggle-ai-circuit`, solo `SUPER_ADMIN`):**
```json
{ "enabled": true }
```
```json
{ "state": "OPEN" }
```

**Endpoints Internos IoT (`x-internal-api-key` obligatorio, validación Zod `.strict()`):**

- `POST /api/v1/internal/iot/quarantine` (**R-CLIM-01**):
```json
{
  "message_id": "b7e4f912-8a21-4c9a-9f1a-01a2b3c4d5e6",
  "rule_code": "R-CLIM-01",
  "device_id": "env-01",
  "site_id": "SEDE-MCH",
  "warehouse_id": "BOD-MCH-A",
  "temperature_c": 28.5,
  "humidity_pct": 72.0,
  "reason": "Excursión térmica sostenida > 22 °C",
  "timestamp": "2027-01-04T10:15:32.104Z"
}
```

- `POST /api/v1/internal/biometric/access` (**R-BIO-02**):
```json
{
  "message_id": "b7e4f912-8a21-4c9a-9f1a-01a2b3c4d5e7",
  "device_id": "bio-01",
  "site_id": "SEDE-MCH",
  "warehouse_id": "BOD-MCH-A",
  "event_type": "FINGERPRINT_DENIED",
  "employee_code": "",
  "confidence": 12,
  "consecutive_failures": 3,
  "replayed": false,
  "timestamp": "2027-01-04T10:16:00.000Z"
}
```

- `POST /api/v1/internal/approvals/biometric-sign` (**R-BIO-03**):
```json
{
  "message_id": "b7e4f912-8a21-4c9a-9f1a-01a2b3c4d5e8",
  "device_id": "bio-01",
  "site_id": "SEDE-MCH",
  "warehouse_id": "BOD-MCH-A",
  "approval_id": "APR-2027-0042",
  "employee_code": "EMP-GER-001",
  "template_hash": "sha256:<64 hex chars>",
  "confidence": 94,
  "timestamp": "2027-01-04T10:17:00.000Z"
}
```

- `POST /api/v1/internal/iot/operational-alert` (**R-OPS-04**):
```json
{
  "message_id": "b7e4f912-8a21-4c9a-9f1a-01a2b3c4d5e9",
  "rule_code": "R-OPS-04",
  "device_id": "stock-01",
  "site_id": "SEDE-GYE",
  "warehouse_id": "BOD-GYE-TL",
  "alert_kind": "HOPPER_LOW",
  "hopper_level_pct": 14.5,
  "reason": "Nivel de tolva por debajo de 20%",
  "timestamp": "2027-01-04T10:18:00.000Z"
}
```

- `POST /api/v1/internal/iot/telemetry-push` (broadcast WS/SSE directo):
```json
{
  "event": "telemetry.updated",
  "site_id": "SEDE-MCH",
  "warehouse_id": "BOD-MCH-A",
  "device_id": "env-01",
  "temperature_c": 20.4,
  "humidity_pct": 58.1,
  "is_late": false,
  "timestamp": "2027-01-04T10:18:10.000Z"
}
```

### 2.3 Contratos que el Backend ESPERA de Equipo 2

- **De Auto 1 (IoT / TimescaleDB):** crear la hypertable `iot.telemetry_climate` con las columnas exactas:
  - `ts`, `device_id`, `warehouse_id`, `site_id`, `temperature_c`, `humidity_pct`.
  - *(Mientras la tabla no exista, `/erp/batches/:qr` devuelve `climateHistory: []` y `/dashboard/kpis` mantiene el backend operativo sin errores).*
- **De Auto 2 (IA):** exponer en `ai-assistant-svc` el endpoint **`POST ${AI_ASSISTANT_URL}/chat`** (default `http://localhost:8001/chat`), recibiendo:
  - Body: `{ "question": "...", "site_id": "SEDE-MCH" | null, "role": "GERENTE_SEDE" }`
  - Headers reenviados: `Authorization: Bearer <jwt-del-usuario>` y `X-Trace-Id`.
  - Con ese mismo `Authorization`, `ai-assistant-svc` llama a `GET /api/v1/ai-tools/*` para obtener cifras reales filtradas por RBAC/sede.

---

## 3. ¿Qué DA (Devuelve y Emite) el Backend?

### 3.1 Ejemplos de Respuestas REST

**Login (`201 Created`):**
```json
{
  "accessToken": "<jwt>",
  "refreshToken": "<refresh-jwt>",
  "tokenType": "Bearer",
  "user": {
    "id": "...",
    "email": "gerencia@aureakakao.ec",
    "fullName": "Valeria Mendoza (GG)",
    "role": "GERENTE_GENERAL",
    "siteId": null,
    "hasBiometric": true
  }
}
```

**Venta ERP (`201 Created` la primera vez; `200 OK` en replay idempotente):**
- Header devuelto: `X-Idempotency-Replayed: false | true`
```json
{
  "id": "...",
  "orderNumber": "VTA-2026-482910",
  "siteId": "SEDE-MCH",
  "status": "CONFIRMADA",
  "totalAmount": 7.5,
  "totalCost": 4.2,
  "items": [ ... ],
  "createdAt": "2026-12-28T16:44:51.000Z"
}
```

**AI Tools (`200 OK`, siempre con bloque `source` verificable):**
```json
{
  "data": {
    "revenue_usd": 37.5,
    "gross_margin_pct": 44,
    "sales_orders_count": 5,
    "quarantined_batches_count": 0,
    "pending_approvals_count": 1,
    "active_iot_alerts_count": 0,
    "purchase_orders_count": 1
  },
  "source": {
    "endpoint": "/api/v1/ai-tools/kpis",
    "generated_at": "2026-12-28T16:44:52.000Z",
    "site_scope": "GLOBAL",
    "filters": { "site_id": null }
  }
}
```

**Dashboard (`GET /api/v1/dashboard/kpis`):**
- Devuelve `{ scope, generated_at, cached, kpis: [10 objetos] }`, donde cada KPI tiene `{ code, name, value, target, unit, status: "VERDE"|"AMBAR"|"ROJO", origin }`.

**Degradación controlada de IA (`503 Service Unavailable`):**
```json
{
  "statusCode": 503,
  "error": "ServiceUnavailableException",
  "message": "Asistente IA temporalmente no disponible. El núcleo ERP, IoT, Digital Twin y App Móvil siguen 100% operativos.",
  "fallback": true,
  "reason": "CIRCUIT_OPEN",
  "circuitState": "OPEN",
  "cachedKpis": { ... },
  "path": "/api/v1/ai/chat",
  "trace_id": "ed6abf06-5313-4b4a-9a20-6ad016e2093e",
  "timestamp": "2026-12-28T16:44:51.944Z"
}
```

**Formato estándar de error (`400`, `401`, `403`, `409`, `500`):**
```json
{
  "statusCode": 403,
  "error": "ForbiddenException",
  "message": "Acceso cross-sede denegado: tu usuario pertenece a SEDE-UIO y no puede acceder a SEDE-MCH",
  "path": "/api/v1/sites/SEDE-MCH/warehouses",
  "trace_id": "...",
  "timestamp": "..."
}
```

**Health Ready (`GET /api/v1/health/ready`):**
```json
{
  "status": "ready",
  "checks": {
    "postgres": { "status": "up" },
    "redis": { "status": "up" },
    "rabbitmq": { "status": "up" }
  },
  "timestamp": "..."
}
```

### 3.2 Eventos en Tiempo Real (WebSocket Socket.IO + SSE)

- **WebSocket:** conectar a `ws://<host>:4000/realtime` enviando JWT en `auth: { token }` o header `Authorization: Bearer <jwt>`. El backend asigna automáticamente a la sala `global` (roles globales) o `site:<SITE_ID>` (roles de sede).
- **SSE:** `GET /api/v1/realtime/stream` con `Authorization: Bearer <jwt>` (mismo filtrado por sede).
- **Eventos emitidos:**

| Evento | Cuándo se emite | Campos clave |
|---|---|---|
| `telemetry.updated` | Push desde `POST /internal/iot/telemetry-push` | `site_id`, `warehouse_id`, `device_id`, `temperature_c`, `humidity_pct`, `is_late`, `timestamp` |
| `device.status` | Push LWT `online/offline` | `device_id`, `site_id`, `status`, `timestamp` |
| `alert.triggered` | `R-CLIM-01` (cuarentena) | `alert_id`, `rule_code`, `site_id`, `warehouse_id`, `severity`, `title`, `message` |
| `biometric.event` | `R-BIO-02` (acceso `bio-01`) | `site_id`, `warehouse_id`, `device_id`, `event_type`, `mode`, `consecutive_failures`, `dispatch_blocked` |
| `approval.updated` | `R-BIO-03` (firma física) | `approval_id`, `site_id`, `status`, `verification_method`, `decided_by`, `decided_at` |

- **Eventos en vivo adicionales:**
  - `alert.acknowledged`: emitido al ejecutar `PATCH /api/v1/alerts/:id/acknowledge` (`alert_id`, `site_id`, `status: "RECONOCIDA"`, `acknowledged_by`, `acknowledged_at`).
- **Nuevos endpoints añadidos por propuestas de Frontend (Web + Móvil) y QA (Eq. 3):**
  - `GET /api/v1/alerts` y `PATCH /api/v1/alerts/:id/acknowledge` (persistencia de alertas + WS `alert.acknowledged`).
  - `GET /api/v1/public/batches/:qr` (`@Public()`, certificado QR sin datos financieros ni clientes).
  - `PATCH /api/v1/crm/opportunities/:id` (edición de etapa/probabilidad/monto en CRM con SoD/sede).
  - `GET /api/v1/documents` (listado paginado de evidencias SHA-256 por sede/entidad).
  - `POST /api/v1/users/me/push-token` y `DELETE /api/v1/users/me/push-token` (Expo Push Notifications).
  - `POST /api/v1/erp/batches/:qr/request-release` (solicitud explícita `LIBERACION_CUARENTENA` — `H-06`).
  - CORS ahora expone `X-Idempotency-Replayed`, `X-Trace-Id` y `X-Content-SHA256` (`exposedHeaders`).
  - KPIs (`GET /api/v1/dashboard/kpis`) incluyen `hasData`, `denominator` y `note?` (`H-01..H-03`).
  - `GET /api/v1/erp/batches/:qr` y `GET /api/v1/erp/kardex` aplican aislamiento cross-sede (`H-04`).
  - `REQUIRE_RECEPTION_DOCUMENT=false|true` controla si `documentId` es obligatorio en `POST /scm/receptions` (`H-05`).
- **Docker (4 contenedores en 1 comando):**
  - `docker compose --env-file team-core/backend/.env -f team-core/backend/docker-compose.dev.yml up -d --build` (auto-migra y ejecuta seed idempotente vía `docker-entrypoint.sh`).

### 3.3 Eventos Asíncronos en RabbitMQ

- **Exchange:** `kakao.events` (tipo `topic`, `durable: true`)
- **Colas declaradas:** `erp.invoice.queue` (suscrita a `erp.invoice.requested`) y `erp.invoice.dlq`
- **Formato común (envelope):**
```json
{
  "event_id": "<uuid>",
  "event_type": "erp.invoice.requested",
  "occurred_at": "2026-12-28T16:44:51.000Z",
  "trace_id": "<trace-id>",
  "site_id": "SEDE-MCH",
  "aggregate_type": "sales_orders",
  "aggregate_id": "<order-id>",
  "payload": { "salesOrderId": "...", "orderNumber": "VTA-...", "totalAmount": 7.5 }
}
```
- **Routing keys publicados por `OutboxWorker`:**
  - `erp.sale.created` • `erp.invoice.requested` • `erp.sale.compensated`
  - `iot.quarantine.triggered` • `iot.biometric.alert` • `iot.biometric.signed`
  - `scm.reorder.suggested` • `rules.updated`

---

## 4. ¿Cómo FUNCIONA por dentro?

### 4.1 Pipeline de Seguridad de cada Request HTTP

```text
Request
  -> Helmet + CORS (ALLOWED_ORIGINS)
  -> TraceIdInterceptor (asigna o propaga X-Trace-Id) + Logs JSON Pino
  -> ThrottlerGuard (rate limit)
  -> JwtAuthGuard (JWT local HS256 o fallback OIDC/JWKS; omite @Public)
  -> AuditorReadOnlyGuard (bloquea POST/PUT/PATCH/DELETE con 403 para AUDITOR)
  -> RolesGuard (valida @Roles(...))
  -> SiteScopeGuard (bloquea con 403 cualquier acceso cross-sede)
  -> ValidationPipe (whitelist + forbidNonWhitelisted + transform)
  -> Controller -> Service -> PostgreSQL / Redis / Outbox
  -> AllExceptionsFilter (devuelve JSON con trace_id y graba TODO 403 en audit_logs)
```

### 4.2 Flujo Transaccional de Venta (Concurrencia + Idempotencia + Outbox/DLQ)

1. `POST /api/v1/erp/sales` exige `Idempotency-Key`.
2. `IdempotencyService` toma lock corto en Redis (`SET NX EX 30`) y busca en `idempotency_keys`:
   - Si ya existe con el mismo hash SHA-256 del body → devuelve **`200`** con la respuesta original (`X-Idempotency-Replayed: true`).
   - Si existe con distinto payload → devuelve **`409 Conflict`**.
3. Dentro de **una sola transacción ACID** (`prisma.$transaction`):
   - Ordena los items para evitar *deadlocks*.
   - Bloquea la fila con `SELECT id, qty_on_hand FROM inventory_stocks ... FOR UPDATE`.
   - Valida: `batch.status === 'DISPONIBLE'`, `warehouse.dispatchBlocked === false` y `qty_on_hand >= qty` (además `CHECK (qty_on_hand >= 0)` en BD).
   - Descuenta stock, inserta `stock_movements` (`SALIDA_VENTA`), crea `sales_orders` + `sales_items`, actualiza `customers.lastOrderAt`, inserta `outbox_events` (`erp.sale.created` y `erp.invoice.requested`), guarda `idempotency_keys` y registra `audit_logs`.
4. **`OutboxWorker`** (polling cada 2 s con `FOR UPDATE SKIP LOCKED`) publica a RabbitMQ `kakao.events` propagando `trace_id`.
5. **`InvoiceConsumer`** escucha `erp.invoice.queue`:
   - Flujo normal → emite factura simulada (`FAC-...`) y pasa venta a **`FACTURADA`**.
   - Si falla (o Chaos `outbox-failure = true`) → reintenta 3 veces → envía a **`erp.invoice.dlq`** → ejecuta **compensación automática**: devuelve stock bajo `FOR UPDATE`, inserta `COMPENSACION` en kardex, marca venta **`COMPENSADA`**, publica `erp.sale.compensated` y audita.

### 4.3 Flujo IoT, Biometría `bio-01` y Digital Twin 2D

- **Excursión térmica (`R-CLIM-01`):** `POST /internal/iot/quarantine` → lotes `DISPONIBLE` de la bóveda pasan a `CUARENTENA_CALIDAD` (ventas devuelven `409`), se crea `iot_alert` (`CRITICA`), `reorder_suggestion` en SCM, `outbox_events`, `audit_logs` y evento WS/SSE `alert.triggered`.
- **3 huellas fallidas (`R-BIO-02`):** `POST /internal/biometric/access` → registra en `biometric_access_logs`; si `consecutive_failures >= maxDenied` (configurable en BD, default `3`), activa `warehouses.dispatch_blocked = true` (bloquea ventas en esa bóveda), crea alerta crítica y emite WS/SSE `biometric.event`.
- **Firma física (`R-BIO-03`):** `POST /internal/approvals/biometric-sign` → verifica `employee_code` + `template_hash` (tiempo constante), valida rol gerencial y **SoD** (`creador ≠ firmante`), aprueba con `BIOMETRIC_PHYSICAL`, actualiza la OC a `APROBADA` (o libera lote de cuarentena) y emite WS/SSE `approval.updated`.

### 4.4 Flujo del Asistente IA y Degradación Controlada

- `POST /api/v1/ai/chat` reenvía la pregunta + `Authorization` + `X-Trace-Id` a `ai-assistant-svc` con timeout de **`4 s`** (`AI_TIMEOUT_MS`).
- El `CircuitBreakerService` abre el circuito tras 3 fallos consecutivos (cooldown 30 s) y devuelve `503` estructurado con `fallback: true` y métricas cacheadas en Redis (`cachedKpis`).
- El ERP, IoT, Digital Twin y App Móvil nunca se caen aunque `ai-assistant-svc` esté apagado.

### 4.5 Flujo de Cambio Inesperado (< 60 s)

- `PATCH /api/v1/rules/:code` actualiza `iot_alert_rules` en PostgreSQL, registra el antes/después en `audit_logs` y deja el evento `rules.updated` en `outbox_events` para que `iot-ingestion-svc` recargue los umbrales en caliente **sin reiniciar contenedores**.
