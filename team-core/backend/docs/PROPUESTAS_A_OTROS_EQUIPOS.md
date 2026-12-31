# Propuestas, Respuestas y Dependencias del Backend hacia Otros Equipos

> **Rama de referencia:** `feat/core-frontend-proposals` (base `main` `d2111b4`)  
> **Ownership:** Dev 1 — Backend & Datos (`team-core/backend/` + co-ownership de `packages/contracts/`).  
> **Regla de aislamiento:** este documento es simétrico a `team-core/web/docs/PROPUESTAS_BACKEND_Y_AUTOMATIZACION.md`, `team-core/mobile/docs/PROPUESTAS_BACKEND_Y_AUTOMATIZACION.md` y `team-automation/ops/docs/PENDIENTES_Y_DEPENDENCIAS.md`. Ningún código fuera de `team-core/backend/` y `packages/contracts/` ha sido modificado por Backend.

Este archivo está redactado para que tanto los **integrantes de cada sub-equipo** como sus **asistentes de IA** sepan exactamente:
1. Qué requerimientos de Frontend y QA ya están **cerrados y verificados** en el Backend.
2. Qué acciones concretas se proponen a **Dev 2 (Web + Móvil)**, **Auto 1 (IoT / Biometría)**, **Auto 2 (BI / IA / DevOps)** y **Equipo 3 (Docs / QA)**.
3. Qué contratos, columnas SQL, puertos, headers y fixtures demo se deben respetar para una integración sin fricción.

---

## 1. Resumen de lo ya implementado por Backend (respuestas a Frontend y QA)

| Origen | Requerimiento / Hallazgo | Estado en Backend | Endpoints / Contratos / Archivos |
|---|---|---|---|
| **Web / Móvil** | Exponer headers personalizados en CORS + orígenes dev (`exp://`, túneles) | **Implementado** | `src/main.ts` (`exposedHeaders: ['X-Idempotency-Replayed', 'X-Trace-Id', 'X-Content-SHA256']`; `exp://`, `*.trycloudflare.com`, `*.ngrok-free.app` cuando `NODE_ENV !== 'production'`) |
| **Web / Móvil** | Persistencia de alertas y reconocimiento real + broadcast tiempo real | **Implementado** | `GET /api/v1/alerts`, `PATCH /api/v1/alerts/:id/acknowledge` (`SUPER_ADMIN`, `GERENTE_GENERAL`, `GERENTE_SEDE`, `OPERADOR_BODEGA`), evento WS/SSE `alert.acknowledged` en `@kakao-nexus/contracts` |
| **Web / Móvil** | Lectura QR pública sin JWT y sin datos financieros internos | **Implementado** | `@Public()` `GET /api/v1/public/batches/:qr` (`climateSummary` + origen/fechas/estado, cero precios/costos) |
| **Web** | Mover tarjetas entre columnas del Pipeline CRM | **Implementado** | `PATCH /api/v1/crm/opportunities/:id` (con aislamiento por sede y `audit_logs`) |
| **Web** | Listado auditable de evidencias documentales SHA-256 | **Implementado** | `GET /api/v1/documents` (paginado, filtrado por `site_id`, `entity_type`, `entity_id`) |
| **Móvil** | Push notifications Expo para alertas críticas | **Implementado** | Migración `20261229000000_add_user_push_tokens` (`user_push_tokens`), `POST/DELETE /api/v1/users/me/push-token`, `ExpoPushService` no bloqueante (timeout 3 s) disparado desde `OutboxWorker` |
| **Web / Móvil** | Clúster Docker único de 4 contenedores (sin consola manual) | **Implementado** | `team-core/backend/docker-compose.dev.yml` (`postgres-timescale`, `redis`, `rabbitmq`, `backend`) + `docker-entrypoint.sh` (`prisma migrate deploy` + seed idempotente opcional) |
| **QA (`H-01..H-03`)** | KPIs honestos sin falsos `98.8` / `100` ni valoración errónea en `KPI-08` | **Implementado** | `dashboard.service.ts`: conserva `value: number` y `status` (100 % compatible con Web/Móvil) y añade `hasData`, `denominator`, `note?`; `KPI-03` por merma real; `KPI-08` valoración monetaria |
| **QA (`H-04`)** | Aislamiento de sede en `GET /erp/batches/:qr` y `GET /erp/kardex` | **Implementado** | Validación de `siteScope` (`403` auditado en acceso cross-sede) |
| **QA (`H-05`)** | Control de obligatoriedad de `documentId` en `POST /scm/receptions` | **Implementado (configurable)** | Controlado por `REQUIRE_RECEPTION_DOCUMENT` (default `false`); siempre audita `hasEvidenceDocument` |
| **QA (`H-06`)** | Endpoint explícito para solicitar liberación de cuarentena | **Implementado** | `POST /api/v1/erp/batches/:qr/request-release` (crea solicitud `LIBERACION_CUARENTENA`) |

**Evidencia verificada en la rama:** `nest build` OK, Jest unitarios `6/6` suites (`18/18` tests), Supertest integración `1/1` suite (`7/7` tests), clúster Docker `4/4 healthy`, `packages/contracts/openapi.json` actualizado con **63 rutas**.

---

## 2. Propuestas para Dev 2 (`team-core/web` + `team-core/mobile`)

### 2.1 Alertas persistentes en reemplazo del estado local
- Sustituir la hidratación indirecta y el *ack* en memoria por:
  - `GET /api/v1/alerts?site_id=&status=&severity=&limit=50&offset=0`
  - `PATCH /api/v1/alerts/:id/acknowledge` (roles autorizados: `SUPER_ADMIN`, `GERENTE_GENERAL`, `GERENTE_SEDE`, `OPERADOR_BODEGA`).
- Escuchar el nuevo evento WS/SSE **`alert.acknowledged`** (ya exportado en `@kakao-nexus/contracts`, `src/events/ws-events.schema.ts`) para sincronizar el estado `RECONOCIDA` en todas las sesiones abiertas.

### 2.2 Vista pública QR (`/lote/[qr]`)
- Consumir `@Public()` **`GET /api/v1/public/batches/:qr`** sin enviar JWT. No expone costos ni precios y devuelve `climateSummary` seguro para clientes finales y jurado.

### 2.3 CRM Kanban, Documentos y Liberación de Cuarentena
- **CRM Kanban:** conectar drag/drop o cambio de etapa a `PATCH /api/v1/crm/opportunities/:id`.
- **Auditoría documental:** conectar la tabla de evidencias SHA-256 a `GET /api/v1/documents`.
- **Liberación de cuarentena (`H-06`):** conectar el botón de solicitud de liberación a `POST /api/v1/erp/batches/:qr/request-release` (genera una aprobación `LIBERACION_CUARENTENA`).

### 2.4 Campos aditivos honestos en `KpiCard` (`H-01..H-03`)
- La respuesta de KPIs **no rompe** la tipificación actual (`value: number`, `status: 'VERDE' | 'AMBAR' | 'ROJO'`).
- Se propone mostrar de forma opcional un badge o tooltip **`"Sin datos"`** cuando `hasData === false` (y opcionalmente `denominator` / `note` si están presentes).

### 2.5 Push Notifications Expo en Móvil
- Al iniciar sesión (tras obtener permiso del SO), enviar `POST /api/v1/users/me/push-token`.
- Al cerrar sesión, eliminar el token con `DELETE /api/v1/users/me/push-token`.
- El backend envía push de forma no bloqueante (timeout 3 s) en `iot.quarantine.triggered` e `iot.biometric.alert`.

### 2.6 Clúster Docker de 4 contenedores (sin consola manual)
Para evitar levantar Postgres, Redis, RabbitMQ y NestJS por separado:

```powershell
# Primera vez (copiar .env local, ignorado por Git)
Copy-Item team-core\backend\.env.example team-core\backend\.env

# Levantar los 4 contenedores juntos (incluye migraciones Prisma + seed automático)
docker compose --env-file team-core/backend/.env -f team-core/backend/docker-compose.dev.yml up -d --build

# Tras hacer `git pull`, reconstruir y reiniciar solo la imagen del backend
docker compose --env-file team-core/backend/.env -f team-core/backend/docker-compose.dev.yml up -d --build backend
```

### 2.7 Recordatorio de CORS, headers y casing
- **Headers expuestos por CORS:** `X-Idempotency-Replayed`, `X-Trace-Id`, `X-Content-SHA256`.
- **Orígenes dev habilitados** (`NODE_ENV !== 'production'`): `exp://`, `*.trycloudflare.com`, `*.ngrok-free.app` además de `ALLOWED_ORIGINS`.
- **Convención de casing:** body REST externo en `camelCase`; filtros query `GET` en `snake_case`; payloads WS/SSE, RabbitMQ, `/internal/*` y `source` de `ai-tools` en `snake_case`.

---

## 3. Propuestas para Auto 1 (IoT / Biometría `bio-01` / EMQX / `iot-ingestion-svc`)

### 3.1 Hypertable TimescaleDB `iot.telemetry_climate` (aislamiento de esquema)
- Crear la hypertable **exclusivamente en el esquema `iot`** (nunca en `public`, que pertenece a Prisma).
- El backend lee por `$queryRaw` parametrizado esperando **exactamente estas 6 columnas**:
  - `ts`
  - `device_id`
  - `site_id`
  - `warehouse_id`
  - `temperature_c`
  - `humidity_pct`

### 3.2 Contratos `@kakao-nexus/contracts` y endpoints internos
- Importar `@kakao-nexus/contracts` (esquemas Zod `.strict()`).
- Enviar el header **`x-internal-api-key`** en las 5 rutas internas:
  - `POST /api/v1/internal/iot/quarantine`
  - `POST /api/v1/internal/biometric/access`
  - `POST /api/v1/internal/approvals/biometric-sign`
  - `POST /api/v1/internal/iot/operational-alert`
  - `POST /api/v1/internal/iot/telemetry-push`
- **Deduplicación:** deduplicar `message_id` en Redis antes de invocar `/internal/iot/quarantine`.
- **Frecuencia sugerida:** empujar telemetría cada **~5 s** por sensor hacia `/internal/iot/telemetry-push` para alimentar sparklines y el Digital Twin 2D sin saturar Socket.IO.

### 3.3 Regla de Oro Biométrica (`bio-01`)
- Publicar en QoS 2 cumpliendo el formato estricto **`^sha256:[a-f0-9]{64}$`**.
- **Prohibido** enviar, persistir o loguear imágenes o plantillas crudas de huella.
- **Prueba E2E física sugerida:** usar el usuario sembrado `EMP-GER-001` (`gerencia@aureakakao.ec`, hash de `AUREA-BIO01-EMP-GER-001-DEMO-TEMPLATE`) para firmar la aprobación **`APR-2027-0042`** (asociada a `OC-2027-0042`).

### 3.4 Recarga en caliente de reglas dinámicas
- Suscribirse al exchange RabbitMQ **`kakao.events`** (tipo `topic`) con routing key **`rules.updated`** para recargar en caliente los umbrales `R-CLIM-01..R-OPS-04` sin reiniciar `iot-ingestion-svc`.

---

## 4. Propuestas para Auto 2 (BI Metabase / ML / `ai-assistant-svc` / DevOps)

### 4.1 Contrato de `ai-assistant-svc` (`POST :8001/chat`)
- Exponer `POST :8001/chat` recibiendo `{ question, site_id, role }` junto con los headers `Authorization` y `X-Trace-Id`.
- **Regla de seguridad crítica:** reenviar **exactamente el mismo header `Authorization` del usuario final** al consultar `GET /api/v1/ai-tools/*` (nunca usar credenciales administrativas).
- Responder **`{ answer, sources, data }`** en **`< 4,000 ms`**. Si el servicio supera los 4 s o falla, el proxy del backend abre Circuit Breaker y devuelve `503 { fallback: true, cachedKpis }`.

### 4.2 Integración del servicio `backend` en el `docker-compose.yml` raíz / producción
- Integrar el servicio `backend` usando `team-core/backend/Dockerfile` (`node:24-slim`, multi-stage) dentro de la red `kakao-nexus-net` con:
  - `OTEL_EXPORTER_OTLP_ENDPOINT=http://otel-collector:4318`
  - `OTEL_SERVICE_NAME=kakao-nexus-backend`
  - `NODE_ENV=production`
  - `ALLOWED_ORIGINS=<URL HTTPS Cloud>`
- **Regla crítica de volumen PostgreSQL 18:** `timescale/timescaledb:latest-pg18` exige montar el volumen en **`/var/lib/postgresql`** (no `/var/lib/postgresql/data`).
- **Health checks:** usar `GET /api/v1/health/live` y `GET /api/v1/health/ready`.

### 4.3 ETL/ELT hacia el esquema estrella `analytics.*`
- Mantener el DDL y cargas exclusivamente en el esquema `analytics`.
- Leer en **solo lectura** (sin alterar DDL ni índices de `public`) las tablas:
  - `public.sales_orders`, `public.sales_items`
  - `public.purchase_orders`, `public.receptions`
  - `public.inventory_stocks`, `public.stock_movements`
  - `public.approval_requests`, `public.iot_alerts`, `public.biometric_access_logs`
  - `iot.telemetry_climate` (esquema de Auto 1)

---

## 5. Propuestas para Equipo 3 (Arquitectura / Docs / BPMN / QA)

### 5.1 Matriz de cierre de hallazgos estáticos (`H-01..H-06` de `incidentes.md`)

| Hallazgo | Ajuste realizado en `feat/core-frontend-proposals` | Verificación actual |
|---|---|---|
| **H-01 / H-02** | Eliminados falsos `98.8` / `100` en KPIs sin datos; se añaden `hasData`, `denominator`, `note?` y cálculo de `KPI-03` por merma real | Jest unit (`18/18` PASS) |
| **H-03** | `KPI-08` corregido a valoración monetaria de inventario | Jest unit (`18/18` PASS) |
| **H-04** | Aislamiento de sede aplicado en `GET /api/v1/erp/batches/:qr` y `GET /api/v1/erp/kardex` (`403` auditado cross-sede) | Supertest integración (`7/7` PASS) |
| **H-05** | Flag `REQUIRE_RECEPTION_DOCUMENT` (default `false`); siempre registra `hasEvidenceDocument` en `audit_logs` | Supertest integración + abierto a decisión de defensa |
| **H-06** | Ruta explícita `POST /api/v1/erp/batches/:qr/request-release` creando `LIBERACION_CUARENTENA` | Supertest integración (`7/7` PASS) |

- Especificación OpenAPI actualizada con **63 rutas** en `packages/contracts/openapi.json`.

### 5.2 Nuevos casos sugeridos para QA (`negative-auth.mjs`, Playwright, k6)
- **QR público sin JWT:** `GET /api/v1/public/batches/:qr` responde `200` sin precios ni costos.
- **Alertas + RBAC:** `GET /api/v1/alerts`, `PATCH /api/v1/alerts/:id/acknowledge` y verificación de `403` auditado para roles sin permiso (p. ej., `AUDITOR`, `VENDEDOR_CRM`).
- **Solicitud de liberación (`H-06`):** `POST /api/v1/erp/batches/:qr/request-release`.
- **Aislamiento de sede (`H-04`):** `gerente.uio@aureakakao.ec` intentando leer lotes/kardex de `SEDE-MCH` → `403` registrado en `audit_logs`.
- **Concurrencia k6:** mantener prueba de 20–30 VUs sobre `QR-DEMO-CONC-001` (`qty=5`) validando exactamente `5` ventas OK y el resto rechazadas sin *overselling*.

### 5.3 Decisión abierta para la defensa final (`H-05`)
- Acordar entre Eq. 1, Eq. 2 y Eq. 3 si se activa `REQUIRE_RECEPTION_DOCUMENT=true` en el entorno de demostración/producción (por defecto `false` para no bloquear pruebas manuales rápidas sin subir evidencia).

---

## 6. Referencias y Fixtures Demo

- **Guía ejecutiva del backend:** [`BACKEND_GUIDE.md`](./BACKEND_GUIDE.md)
- **Arquitectura profunda para devs e IAs:** [`AI_CONTEXT_AND_ARCHITECTURE.md`](./AI_CONTEXT_AND_ARCHITECTURE.md)
- **Contrato OpenAPI 3.1 (63 rutas):** [`../../../packages/contracts/openapi.json`](../../../packages/contracts/openapi.json)
- **README y arranque Docker (4 contenedores):** [`../README.md`](../README.md)

### Fixtures sembrados útiles (`prisma/seed.ts`)
- **Contraseña demo para todos los usuarios:** `KakaoNexusDemo2026!`
- **Lote de prueba de concurrencia (k6):** `QR-DEMO-CONC-001` (`BOD-MCH-A`, `qty=5`, `DISPONIBLE`)
- **Lote independiente para venta web (`QA-01`):** `QR-MCH-WEB-001` (`BOD-MCH-B`, `qty=50`, `DISPONIBLE`)
- **Lote independiente en cuarentena (`REQ-QA-06` / `H-06`):** `QR-MCH-QUAR-001` (`BOD-MCH-B`, `qty=25`, `CUARENTENA_CALIDAD`)
- **Orden y aprobación para firma biométrica / SoD:** `OC-2027-0042` / `APR-2027-0042`
- **Biometría vinculada (`bio-01`):** `EMP-GER-001` (`gerencia@aureakakao.ec`, hash de `AUREA-BIO01-EMP-GER-001-DEMO-TEMPLATE`)
- **Sedes:** `SEDE-MCH`, `SEDE-GYE`, `SEDE-UIO`

---

## 7. Respuesta oficial del Backend a `REQ-QA-01..REQ-QA-15` y cierre de `H-07`

- **Fecha y hora de respuesta:** `2026-12-29 22:03:44 -05:00` (`America/Guayaquil`, `UTC-05:00`)
- **Rama:** `feat/core-frontend-proposals` (actualización posterior a `34fbf16`, sin modificar carpetas de otros equipos)
- **Referencia auditada:** `origin/docs/qa-kevin` (`677aaa2`) — `team-docs-qa/docs/REQUERIMIENTOS_A_OTROS_EQUIPOS.md`
- **Decisiones aplicadas:**
  - `REQ-QA-05` (`H-05`): `REQUIRE_RECEPTION_DOCUMENT` se mantiene en `false` por defecto en desarrollo para no romper los formularios actuales de Web/Móvil; ambos modos (`false` y `true`) quedan cubiertos por pruebas automatizadas y se recomienda activar `true` en el `.env` de defensa cuando Dev 2 confirme envío de `documentId` SHA-256.
  - `REQ-QA-01` (rama): los cambios se acumulan en `feat/core-frontend-proposals` para que el líder revise e integre un único PR hacia `main`.

### 7.1 Registro detallado de cambios realizados por Backend (`2026-12-29 22:03:44 -05:00`)

| Cambio | Archivos | Descripción técnica |
|---|---|---|
| **Fix `H-07` (Trace ID antes de Guards) + CORS loopback dev** | `src/common/middleware/trace-id.middleware.ts` *(nuevo)*, `src/main.ts`, `src/app.module.ts`, `src/common/filters/all-exceptions.filter.ts` | Middleware global ejecutado **antes** de `APP_GUARD`: propaga `X-Trace-Id` entrante sanitizado, o usa el `traceId` del span OTel activo, o genera `randomUUID()`. Setea `req.traceId`, `req.headers['x-trace-id']` (Pino) y header `X-Trace-Id`. `AllExceptionsFilter` elimina el fallback `'unknown'`, garantiza header `X-Trace-Id` y correlaciona el mismo ID con `audit_logs.traceId` y `body.trace_id`. En `!isProd`, CORS admite `http://127.0.0.1(:puerto)?` y responde `callback(null, false)` evitando `500`. |
| **Fixtures QA independientes + reinicio no destructivo** | `prisma/seed.ts`, `prisma/reset-qa-fixtures.ts` *(nuevo)*, `src/modules/chaos/chaos.service.ts`, `package.json`, `tsconfig.build.json` | Nuevos lotes en `BOD-MCH-B`: `QR-MCH-WEB-001` (`qty=50`, `DISPONIBLE`, `QA-01`) y `QR-MCH-QUAR-001` (`qty=25`, `CUARENTENA_CALIDAD`, `H-06`). Script `npm run seed:reset-qa-fixtures` que restaura stock/estado y desbloqueo de bodegas **sin borrar** `sales_orders`, `invoices`, `stock_movements`, `audit_logs` ni `iot_alerts`. Además se corrigió `tsconfig.build.json` para excluir `prisma/` completo y mantener `dist/main.js` estable en Docker. |
| **Deduplicación defensiva IoT (Obs. #4 QA)** | `src/modules/iot-bridge/iot-bridge.service.ts` | Inyección `@Optional() RedisService` y lock `SET iot:dedup:quarantine:<message_id> 1 EX 86400 NX` antes de la transacción en `handleQuarantine` (con fallback seguro si Redis no está disponible), evitando alertas y sugerencias de reposición duplicadas. |
| **Compose de integración sobre `kakao-nexus-net`** | `docker-compose.ops-integration.yml` *(nuevo)* | Servicio único `backend` (`kakao-backend`) unido a la red externa `kakao-nexus-net` de `team-automation/ops/docker-compose.yml`. Reutiliza `postgres-timescale:5432`, `redis:6379` y `rabbitmq:5672` sin duplicar BD, volúmenes ni puertos, con `OTEL_EXPORTER_OTLP_ENDPOINT=http://otel-collector:4318`. Mantiene `docker-compose.dev.yml` intacto. |
| **OpenTelemetry completo (Trazas + Métricas + Logs OTLP HTTP)** | `src/instrumentation.ts`, `package.json`, `package-lock.json` | Dependencias OTel alineadas (`@opentelemetry/api@1.9.1`, `api-logs@0.57.2`, `sdk-metrics@1.30.1`, `sdk-logs@0.57.2`, `exporter-metrics-otlp-http@0.57.2`, `exporter-logs-otlp-http@0.57.2`). Exportación OTLP HTTP de las 3 señales hacia `:4318`: `/v1/traces` (Tempo), `/v1/metrics` cada `15 s` (OTel Collector `:8889` → Prometheus, **sin** scrape directo `/metrics` para evitar series duplicadas) y `/v1/logs` (Loki `/otlp`). Helper `emitOtelAuditLog` sin secretos para `403`/`5xx`. |
| **Pruebas unitarias e integración ampliadas** | `test/unit/alerts-and-kpis.spec.ts`, `test/unit/trace-and-qa-fixes.spec.ts` *(nuevo)*, `test/integration/core-flows.spec.ts` | Cobertura de `H-07` (end-to-end real + propagación de header), `KPI-03`/`KPI-08` numéricos, `H-05` (`false` y `true`), `H-06` (ciclo completo `request-release` → SoD `403` → aprobación GG → `DISPONIBLE`), `QA-01` (`QR-MCH-WEB-001`) y deduplicación Redis de `handleQuarantine`. |

### 7.2 Evidencia de verificación ejecutada (`2026-12-29 21:55–22:03 -05:00`)

- **Compilación:** `npm --prefix team-core/backend run build` → `exit 0` (`dist/main.js` confirmado `True`).
- **Unitarias (Jest):** `7/7` suites, **`23/23` tests PASS**.
- **Integración (Supertest vs PG 18 + Redis + RabbitMQ reales):** `1/1` suite, **`8/8` tests PASS** (incluyendo `H-07`, `QA-01` y ciclo completo `H-06`).
- **Validación Compose Ops:** `docker compose -f team-core/backend/docker-compose.ops-integration.yml config --quiet` → `exit 0`.
- **Clúster Docker dev (4 contenedores `healthy`):** `kakao-dev-postgres`, `kakao-dev-redis`, `kakao-dev-rabbitmq`, `kakao-dev-backend` levantados con `--build --wait` (`exit 0`).
- **Reset no destructivo:** `npm --prefix team-core/backend run seed:reset-qa-fixtures` → `qa_fixtures_restored` (`restored: true` en los 3 lotes, tablas históricas intactas).
- **Probe en vivo contra Docker `:4000`:**
  - `GET /api/v1/health/ready` → `200` (`postgres`, `redis`, `rabbitmq` `up`).
  - `OPTIONS /api/v1/auth/login` desde `Origin: http://127.0.0.1:3000` → `204` (`Access-Control-Allow-Origin: http://127.0.0.1:3000`).
  - `GET /api/v1/dashboard/kpis?site_id=SEDE-MCH` (con `gerente.uio@aureakakao.ec`, sin header `X-Trace-Id`) → `403`, `X-Trace-Id` = `body.trace_id` = `audit_logs.traceId` = `99478929-163a-4f61-9c2e-b60d16dbe094`.

### 7.3 Matriz oficial de los 15 requerimientos (`REQ-QA-01..REQ-QA-15`) + `H-07` — qué hizo Backend y qué NO le concierne

| ID | Prio | Estado Backend | Qué resolvió Backend (`team-core/backend/`) | Qué **NO** concierne a Dev 1 (Backend) y **justificación** |
|---|---|---|---|---|
| **H-07** | P0 | **Corregido reportado** | Middleware `trace-id` antes de `APP_GUARD`, sin fallback `'unknown'`, verificado en vivo (`header = body = audit_logs`) y en Supertest | **Retest QA:** corresponde a **Equipo 3 (Kevin)** para cierre oficial en `incidentes.md`. |
| **REQ-QA-01** | P0 | **Parcial (listo por Backend)** | Arranque reproducible en Docker (`4/4 healthy`), `health/live` y `health/ready` verificados, cambios listos en `feat/core-frontend-proposals` | **No concierne a Backend:** decisión de merge a `main`, despliegue LAN/VPN/Cloud, URL final Web y compilación/entrega de APK pertenecen al **Líder**, **Ops (Auto 2)** y **Dev 2 (Web/Móvil)** según `CODEOWNERS` y regla de no hacer merge directo a `main`. |
| **REQ-QA-02** | P0 | **Completado** | 7 usuarios demo por rol/sede, migraciones Prisma, `seed.ts` con `QR-DEMO-CONC-001` (`5`), `QR-MCH-WEB-001` (`50`), `QR-MCH-QUAR-001` (`25`), `OC-2027-0042` / `APR-2027-0042`, `seed:reset-qa-fixtures` y `packages/contracts/openapi.json` (63 rutas) | **No concierne a Backend:** distribución de contraseñas por canal privado (prohibido subir secretos a Git) y validación independiente de QA. |
| **REQ-QA-03** | P0 | **Backend listo (`H-01/H-02/H-03`)** | Tests numéricos de `KPI-03` y `KPI-08`, indicadores `hasData`/`denominator`/`note`, y ficha formal de los 10 KPIs en §7.4 | **No concierne a Backend:** corregir `dashboard-view.tsx` para pintar `"Sin datos"` cuando `hasData=false` (bug visual `H-02` en `team-core/web/`, propiedad de **Dev 2 Web**), y confirmar metas/definiciones gerenciales finales con **BI (Auto 2)** y **Líder**. |
| **REQ-QA-04** | P0 | **Corregido reportado (`H-04` + `H-07`)** | Aislamiento de sede verificado en QR/kardex/dashboard/AI-tools, RBAC/SoD, y trazabilidad `403` correlacionada con `audit_logs` vía `traceId` único | **No concierne a Backend:** pruebas E2E negativas en UI Web/Móvil (**Dev 2**) y retest independiente (**Equipo 3**). |
| **REQ-QA-05** | P0 | **Configurable y probado (`H-05`)** | Flag `REQUIRE_RECEPTION_DOCUMENT` probado en `false` y `true` (`400` sin `documentId` cuando es `true`), audita `hasEvidenceDocument` siempre | **No concierne a Backend:** decidir la política final de negocio para la defensa (**Líder + Equipo 3**) y asegurar que Web/Móvil envíen `documentId` SHA-256 antes de activar `true` (**Dev 2**). |
| **REQ-QA-06** | P0 | **Backend E2E listo (`H-06`)** | Endpoint `POST /api/v1/erp/batches/:qr/request-release`, fixture `QR-MCH-QUAR-001` y test integración E2E (`request-release` → SoD `403` → aprobación GG → `DISPONIBLE`) | **No concierne a Backend:** botón/flujo UI en **Web/Móvil (Dev 2)** y firma física biométrica con lector **`bio-01` (Auto 1)**. |
| **REQ-QA-07** | P0 | **N/A (fuera de alcance Backend)** | Las APIs de ventas, kardex, OC > USD 2,000, QR público, alertas y documentos ya están operativas (63 rutas) | **No concierne a Backend:** implementación, UX, registro de pantallas, integración de push en dispositivo y build del **APK** pertenecen exclusivamente a **`team-core/web/` y `team-core/mobile/` (Dev 2)**. |
| **REQ-QA-08** | P0 | **Soporte defensivo listo** | Deduplicación Redis por `message_id` en `IotBridgeService.handleQuarantine` (Obs. #4 QA) + 5 rutas `/internal/*` con Zod `.strict()` y `x-internal-api-key` | **No concierne a Backend:** broker **EMQX**, esquemas/hypertables `iot.*`, servicio **`iot-ingestion-svc`**, reglas MQTT y pruebas con **hardware físico `bio-01`** pertenecen exclusivamente a **`team-automation/iot-*` y `emqx/` (Auto 1)**. |
| **REQ-QA-09** | P0 | **Listo para integrar con Ops** | Creado `docker-compose.ops-integration.yml` sobre red externa `kakao-nexus-net` sin duplicar BD, volúmenes ni puertos; `docker-compose.dev.yml` se mantiene aislado | **No concierne a Backend:** modificar `team-automation/ops/docker-compose.yml` o ensamblar el `docker-compose.yml` raíz final de producción pertenece a **Auto 2 (Ops)** y **Líder**. |
| **REQ-QA-10** | P1 | **Instrumentación completa lista** | `src/instrumentation.ts` exporta **trazas + métricas + logs** por OTLP HTTP hacia `http://otel-collector:4318` (sin scrape `/metrics` duplicado) + correlación `trace_id` en `audit_logs`, Pino y OTel logs | **No concierne a Backend:** desplegar `otel-collector`/Tempo/Prometheus/Loki/Grafana y adjuntar capturas reales de las 4 herramientas integradas corresponde a **Auto 2 (Ops)** y **Equipo 3 (QA)** una vez levantado el stack combinado. |
| **REQ-QA-11** | P1 | **N/A (fuera de alcance Backend)** | Las 9 tablas fuente `public.*` están migradas y pobladas por `seed.ts` (y documentadas en §4.3) | **No concierne a Backend:** DDL/ETL del esquema estrella **`analytics.*`**, dashboards **Metabase** y métrica predictiva pertenecen exclusivamente a **`team-automation/bi-analytics/` (Auto 2 BI)**. |
| **REQ-QA-12** | P1 | **N/A en código (Backend ya cumple)** | Endpoints `GET /api/v1/ai-tools/*` (scope por JWT) y proxy `POST /api/v1/ai/chat` (timeout `4,000 ms` + Circuit Breaker `503 fallback: true`) ya listos | **No concierne a Backend:** implementación del servicio Python **`ai-assistant-svc` (`:8001`)**, prompts, citado de fuentes y protección contra prompt injection corresponden exclusivamente a **`team-automation/ai-assistant-svc/` (Auto 2 IA)**. |
| **REQ-QA-13** | P0 | **Listo para retest** | k6 ya pasó `5/25` sobre `34fbf16`; `npm run seed:reset-qa-fixtures` restaura `QR-DEMO-CONC-001` (`qty=5`) sin borrar evidencias previas | **No concierne a Backend:** provisionamiento de un entorno aislado de carga (no producción) y ejecución/registro formal de k6 corresponden a **Auto 2 (Ops)** y **Equipo 3 (QA)**. |
| **REQ-QA-14** | P1 | **N/A (fuera de alcance Backend)** | Dockerfile multi-stage (`node:24-slim`), sin secretos versionados y `health/live`/`ready` operativos | **No concierne a Backend:** scripts `backup.sh`/`restore-test.sh`, pruebas de restore en BD temporal, escaneos Trivy/Gitleaks/CI final y terminación **HTTPS** de demo pertenecen exclusivamente a **`team-automation/ops/` (Auto 2 Ops)**. |
| **REQ-QA-15** | P1 | **Actualizado** | Este documento registra fecha/hora (`UTC-05:00`), rama, cambios, pasos, evidencia sanitizada y matriz de propiedad | **No concierne a Backend:** la consolidación en `team-docs-qa/docs/REQUERIMIENTOS_A_OTROS_EQUIPOS.md`, actas y cierre global corresponde a **Equipo 3 (Kevin)**. |

### 7.4 Ficha formal de los 10 KPIs (`REQ-QA-03`, `dashboard.service.ts`)

> Todos los KPIs devuelven `{ code, name, value, target, unit, status, origin, hasData, denominator, note? }`. Cuando `hasData === false`, `value` es `0` y `status` es `'AMBAR'` acompañado de `note` explicativa (nunca `98.8` ni `100` falsos).

| Código | Nombre | Fórmula exacta | Unidad | Período | Fuente SQL | Denominador |
|---|---|---|---|---|---|---|
| **KPI-01** | Ingresos por Sede | `SUM(sales_orders.total_amount)` (excl. `ANULADA`, `COMPENSADA`) | `USD` | Acumulado sede | `public.sales_orders` | N.º de ventas (`_count`) |
| **KPI-02** | Margen Bruto Promedio | `((revenue - cost) / revenue) * 100` | `%` | Acumulado sede | `public.sales_orders` | `revenue` (`USD`) |
| **KPI-03** | Exactitud de Inventario (`H-01`) | `(1 - absShrinkageQty / (totalStockQty + absShrinkageQty)) * 100` | `%` | Acumulado sede | `public.inventory_stocks` + `public.stock_movements` (`AJUSTE_MERMA`, `< 0`) | `totalStockQty + absShrinkageQty` |
| **KPI-04** | Tasa de Merma / Cuarentena | `(quarantinedQty / totalStockQty) * 100` | `%` | Estado actual | `public.inventory_stocks` (`batch.status = CUARENTENA_CALIDAD`) | `totalStockQty` |
| **KPI-05** | Cumplimiento Proveedores (OTIF) | `(count(is_complete AND is_on_time) / total_receptions) * 100` | `%` | Acumulado sede | `public.receptions` | Total recepciones |
| **KPI-06** | Tiempo Ciclo Aprobación OC | `AVG(decided_at - created_at)` en horas | `h` | Acumulado sede | `public.approval_requests` (`decided_at IS NOT NULL`) | Total aprobaciones decididas |
| **KPI-07** | Conversión Pipeline CRM | `(opps_won / (opps_won + opps_lost)) * 100` | `%` | Acumulado sede | `public.opportunities` | Oportunidades cerradas (`GANADA` + `PERDIDA`) |
| **KPI-08** | Rotación de Inventario (`H-03`) | `total_cost_of_sales / SUM(qty_on_hand * unit_cost_usd)` | `x` | Acumulado sede | `public.sales_orders` + `public.inventory_stocks` + `public.products` | Valor monetario de inventario (`USD`) |
| **KPI-09** | Integridad Climática (IoT) | `(samples_in_range[16–22 °C, 50–65 %] / total_samples) * 100` | `%` | Acumulado sede | `iot.telemetry_climate` (lectura `$queryRaw` segura) | Total lecturas IoT |
| **KPI-10** | Cumplimiento Biométrico (IoT) | `(count(FINGERPRINT_MATCH) / total_bio_events) * 100` | `%` | Acumulado sede | `public.biometric_access_logs` | Total eventos biométricos |

### 7.5 Arranque integrado con Ops (`REQ-QA-09` + `REQ-QA-10`)

```powershell
# 1. Levantar stack base + observabilidad de Ops (crea red kakao-nexus-net)
docker compose -f team-automation/ops/docker-compose.yml --profile observability up -d

# 2. Unir el Backend a kakao-nexus-net (sin duplicar Postgres/Redis/RabbitMQ/volúmenes)
docker compose --env-file team-core/backend/.env -f team-core/backend/docker-compose.ops-integration.yml up -d --build
```

- **Estrategia de métricas sin duplicidad (`REQ-QA-10`):** el Backend empuja **trazas (`/v1/traces`), métricas (`/v1/metrics` cada `15 s`) y logs (`/v1/logs`) por OTLP HTTP** hacia `http://otel-collector:4318`. No se habilita un endpoint `/metrics` directo para scrape en `prometheus.yml`, evitando series duplicadas con el exportador `otel-collector:8889`.

### 7.6 Fila lista para copiar al historial de Equipo 3 (`team-docs-qa/docs/REQUERIMIENTOS_A_OTROS_EQUIPOS.md`)

```markdown
| 2026-12-29 22:03:44 -05:00 | v1.1 / Dev 1 (Backend) | `H-07`, `REQ-QA-02..06`, `09`, `10`, `13`, `15` en `feat/core-frontend-proposals` (post `34fbf16`): TraceIdMiddleware antes de guards + CORS `127.0.0.1` dev, fixtures `QR-MCH-WEB-001` y `QR-MCH-QUAR-001` + `seed:reset-qa-fixtures` no destructivo, deduplicación Redis en `handleQuarantine`, `docker-compose.ops-integration.yml` sobre `kakao-nexus-net`, OTLP completo (trazas+métricas+logs), fix `tsconfig.build.json`. Evidencia: build OK, `23/23` unit, `8/8` integración, `4/4` Docker healthy, probe `H-07` `403` `header=body=audit_logs`. Ver `team-core/backend/docs/PROPUESTAS_A_OTROS_EQUIPOS.md` §7. | Corregido reportado (retest QA pendiente) |
```

---

## 8. Remediación `H-08` (Seguridad Docker/Deps), `KPI-01`/`KPI-06` y OTLP `201` (`REQ-QA-10`)

- **Fecha y hora:** `2026-12-29 23:33:43 -05:00` (`America/Guayaquil`, `UTC-05:00`)
- **Rama:** `feat/core-frontend-proposals` (actualización posterior a `159c724`)
- **Referencias revisadas:** `origin/docs/qa-kevin` (`936016f`) y `origin/feat/ai-bi-ops-cortex` (`42d6b92`)
- **Alcance estricto:** únicamente `team-core/backend/` (sin modificar carpetas de otros equipos).

### 8.1 Tratamiento de `H-08` (`REQ-QA-14` — Trivy + `npm audit`)

| Vector de hallazgo en `159c724` | Acción aplicada en Backend | Resultado verificado |
|---|---|---|
| **Base Debian 12.15** (`454` registros: `1` crítico `zlib1g` `CVE-2023-45853` `will_not_fix`, `90` altos) | `Dockerfile` migrado de `node:24-slim` → **`node:24-alpine`** (mantiene Node.js 24 LTS oficial exigido por el enunciado; `apk add --no-cache openssl ca-certificates`; `HEALTHCHECK` nativo con `node` sin `curl`). | Imagen construida y validada `4/4 healthy` (`sha256:d9d3a17bbabe20456d4bcadd4cc5c453ecdbc9e3101cb3f16c918f928b4a51de`). Pendiente reescaneo Trivy por QA. |
| **`npm` global en etapa `runner`** (`23` altos: `tar` ×22, `promzard` ×1) | Eliminados `/usr/local/lib/node_modules/npm`, `npx`, `corepack` y `yarn` del `runner`. `docker-entrypoint.sh` ejecuta `./node_modules/.bin/prisma` y `./node_modules/.bin/tsx` directo. | Confirmado en vivo en contenedor: `command -v npm` → **`NO_GLOBAL_NPM`**. |
| **OpenTelemetry (`4` altos: `CVE-2026-44902`, `CVE-2026-59892`)** | Actualizada familia OTel a **`@opentelemetry/sdk-node@0.303.0`**, `auto-instrumentations-node@0.85.0`, `exporter-*-otlp-http@0.303.0`, `sdk-metrics@3.2.0`, `sdk-logs@3.2.0`, `api-logs@0.223.0`, `api@^1.10.0`. `instrumentation.ts` adaptado a `metricReaders` y `BatchLogRecordProcessor({ exporter })`. | Eliminados los 4 altos OTel en `npm audit`. |
| **`deepmerge-ts` (`CVE-2026-40345`) y `effect` (`CVE-2026-121707`)** | Agregados `overrides` compatibles en `package.json`: **`deepmerge-ts: 8.0.3`**, **`effect: 3.22.6`** (mantiene Prisma 6.19.3 y Effect v3 API). | `prisma validate` OK, `prisma generate` OK, `migrate deploy` + `seed.ts` OK en contenedor Alpine. |
| **`npm audit --omit=dev`** | `56` (`46` moderadas, `10` altas) → **`1` (`high`: únicamente `zod@3.24.2`)**. En conjunto completo (`dev` incluido): `59` → **`4` (`3` moderadas, `1` alta)**. | **Excepción justificada `zod@3.24.2`** (ver abajo). |

#### Excepción justificada — `zod@3.24.2` (`GHSA-mrhx-c7xc-m3w5`)
- **Motivo:** `npm audit` sugiere `zod@4.6.7`, cambio SemVer **mayor** con breaking changes que comparte `packages/contracts`, `team-core/web` y `team-core/mobile`. A días de la defensa final no es seguro forzar migración a `zod@4` en todo el monorepo.
- **Mitigaciones activas:** límite de payload JSON (`100kb` por defecto en Express), `@nestjs/throttler` (`120 req/min` por cliente), `ValidationPipe` (`whitelist: true`, `forbidNonWhitelisted: true`) en endpoints REST, y uso de esquemas acotados/estrictos (`.strict()`). Se planifica migración a `zod@4` en un sprint posterior coordinado entre Eq. 1 y Auto 1.

### 8.2 Fixes de KPIs y Telemetría OTLP `201` (`REQ-QA-03` y `REQ-QA-10`)

- **`KPI-01` (`dashboard.service.ts`, ampliación `H-02`):** cuando `salesAgg._count === 0` (`hasData === false`), ahora devuelve **`status: 'AMBAR'`** y **`note: 'Sin ventas facturadas/confirmadas'`** (verificado en vivo en `SEDE-UIO`).
- **`KPI-06` (`dashboard.service.ts`):** agregado filtro **`approvalType: ApprovalType.ORDEN_COMPRA`** para que aprobaciones de `LIBERACION_CUARENTENA` (`H-06`) no contaminen el promedio ni el denominador de OC (verificado en vivo en `SEDE-UIO`: `denominator: 0`).
- **OTLP `201` + métricas de baja cardinalidad (`src/instrumentation.ts` + `src/common/middleware/trace-id.middleware.ts`):**
  - Nuevas métricas OTLP push (sin `trace_id` en etiquetas): `http_server_requests_total` (contador) y `http_server_request_duration_ms` (histograma) por `http_method` y `http_status_code`.
  - Nuevo log OTLP `INFO`/`WARN`/`ERROR` sanitizado en `res.on('finish')` (omite `/api/v1/health/live`, cero tokens/payloads), garantizando que tanto **ventas `201`** como **rechazos `403`** queden correlacionados por `trace_id` en **Loki**, **Tempo**, **Prometheus** y **Grafana v2** durante la sesión conjunta `retest-ops-42d6b92.md`.
- **Healthchecks Compose sin `curl`:** actualizados `docker-compose.dev.yml` y `docker-compose.ops-integration.yml` para usar `fetch` nativo de Node 24.
- **Limpieza GitGuardian en PR #5 (`2026-12-29 23:39 -05:00`, commit `d43a381`):** se eliminaron todas las contraseñas/claves por defecto de `docker-compose.dev.yml`, `docker-compose.ops-integration.yml` y `.env.example`, y se consolidó `feat/core-frontend-proposals` en un único commit limpio para pasar GitGuardian. Todo `.env` local debe incluir ahora `POSTGRES_PASSWORD`, `REDIS_PASSWORD`, `RABBITMQ_PASSWORD`, `INTERNAL_API_KEY` y `JWT_SECRET` (ver plantilla actualizada en `team-core/backend/.env.example`).

### 8.3 Evidencia de verificación (`2026-12-29 23:28–23:33 -05:00`)

- **Compilación:** `npm --prefix team-core/backend run build` → `exit 0` (`dist/main.js` = `True`).
- **Unitarias (Jest):** `7/7` suites, **`23/23` tests PASS** (incluye nuevas aserciones `KPI-01` sin datos y filtro `KPI-06`).
- **Integración (Supertest vs PG 18 + Redis + RabbitMQ):** `1/1` suite, **`8/8` tests PASS**.
- **`npm audit --omit=dev`:** `1` alta (`zod@3.24.2`, excepción justificada); **0** en OpenTelemetry, `deepmerge-ts` y `effect`.
- **Docker Compose Ops:** `docker compose -f team-core/backend/docker-compose.ops-integration.yml config --quiet` → `exit 0`.
- **Docker Alpine `4/4 healthy`:** imagen `backend-backend:latest` (`sha256:d9d3a17bbabe20456d4bcadd4cc5c453ecdbc9e3101cb3f16c918f928b4a51de`), `NO_GLOBAL_NPM` confirmado.
- **Probes en vivo (`:4000`):** `health/ready` `200`, `KPI-01` UIO `AMBAR`/`hasData: false`/`note`, `KPI-06` UIO `denominator: 0`, `H-07` `403` `X-Trace-Id === body.trace_id`.
- **Reset no destructivo:** `npm run seed:reset-qa-fixtures` → `qa_fixtures_restored` (`restored: true` en los 3 lotes).

### 8.4 Decisiones pendientes del Líder y alcance ajeno justificado

- **Pendiente del Líder:**
  1. Revisar e integrar a `main` las ramas `feat/core-frontend-proposals`, `feat/ai-bi-ops-cortex` (`42d6b92`) y `docs/qa-kevin` (`936016f`), y definir si se sincroniza o retira `origin/develop` (`83f2b6f`).
  2. Definir política final **`H-05`** (`REQUIRE_RECEPTION_DOCUMENT`: `false` vs `true` en entorno demo).
  3. Aprobar definiciones de negocio pendientes de **`catalogo-kpi.md`** (ventana mensual vs acumulada, contraste físico vs proxy merma en `KPI-03`, grano OC en `KPI-05`, inventario promedio en `KPI-08`, umbrales dinámicos en `KPI-09`, universo biométrico en `KPI-10`).
- **Fuera del alcance de Dev 1 (Backend):**
  - **Dev 2 (Web/Móvil):** `H-02` visual (`dashboard-view.tsx`), `H-08` `npm audit` de `web` y `mobile`, UI de `H-06` y APK.
  - **Auto 1 (IoT/Biometría):** `bio-01` físico, EMQX, hypertables `iot.*`, `iot-ingestion-svc` y pruebas MQTT.
  - **Auto 2 (Ops/BI/IA):** sesión conjunta `retest-ops-42d6b92.md` (`REQ-QA-09/10`), ETL `analytics.*`, dashboards Metabase, `ai-assistant-svc` (`:8001`) y backup/restore integrado (`QA-10`).
  - **Equipo 3 (QA):** reescaneo Trivy de la nueva imagen `node:24-alpine` y cierre de `H-08`, `KPI-01`, `KPI-06`.

### 8.5 Fila lista para copiar al historial de Equipo 3

```markdown
| 2026-12-29 23:39:00 -05:00 | v1.2 / Dev 1 (Backend) | `H-08`, `KPI-01`, `KPI-06`, `REQ-QA-10` y limpieza GitGuardian en `feat/core-frontend-proposals` (`d43a381` consolidado): Dockerfile `node:24-alpine` sin `npm`/`npx`/`yarn` global (`NO_GLOBAL_NPM`, digest `sha256:d9d3a17bbabe20456d4bcadd4cc5c453ecdbc9e3101cb3f16c918f928b4a51de`), OTel `sdk-node@0.303.0` + `auto-instrumentations-node@0.85.0`, overrides `deepmerge-ts@8.0.3` y `effect@3.22.6` (`npm audit --omit=dev`: `56→1`, excepción justificada `zod@3.24.2`), `KPI-01` sin datos (`AMBAR`+`note`), `KPI-06` filtro `ORDEN_COMPRA`, métricas/logs OTLP HTTP `201`, y Compose sin contraseñas por defecto (`POSTGRES_PASSWORD`, `REDIS_PASSWORD`, `RABBITMQ_PASSWORD`, `INTERNAL_API_KEY`, `JWT_SECRET` en `.env`). Evidencia: build OK, `23/23` unit, `8/8` integración, `4/4` Alpine healthy. Ver `team-core/backend/docs/PROPUESTAS_A_OTROS_EQUIPOS.md` §8. | Corregido reportado (reescaneo Trivy y retest QA pendientes) |
```

---

## 9. Cierre de Auditoría Global Backend (`BE-01..BE-05` — `docs-global/` sobre `main` `5e1cacc`)

- **Fecha y hora:** `2026-12-31 09:29:56 -05:00` (`America/Guayaquil`, `UTC-05:00`)
- **Rama nueva:** `fix/backend-audit-be01-be05` (creada desde `origin/main` `5e1cacc`, PR #1–#16 ya integrados)
- **Alcance estricto:** únicamente `team-core/backend/` — **cero cambios** en `packages/contracts/openapi.json`, compatibilidad **100 %** preservada con Web (`245158b`), Móvil (`962179a`) y `ai-assistant-svc`.

### 9.1 Cambios aplicados (`BE-01..BE-05`)

| ID | Prio | Archivos | Acción implementada | Evidencia verificada |
|---|:---:|---|---|---|
| **BE-01** | P1 | `src/modules/iot-bridge/iot-bridge.service.ts` | `handleOperationalAlert` ahora deduplica `message_id` en Redis (`SET iot:dedup:operational:<message_id> 1 EX 86400 NX`, fallback seguro) y emite **`WS_EVENT_NAMES.ALERT_TRIGGERED`** (`severity: 'MEDIA'`) hacia `RealtimeGateway` (Digital Twin Web + Alertas Móvil). | Unit PASS + Probe en vivo (`1ª`: `alert_created`, `2ª`: `deduplicated: true`) |
| **BE-02** | P1 | `src/modules/iot-bridge/iot-bridge.service.ts` | `getAiKpis` actualizado a `status: { notIn: ['ANULADA', 'COMPENSADA'] }` para paridad exacta con `DashboardService.getKpis` tras compensación Outbox/DLQ. | Unit PASS |
| **BE-03** | P1 | `src/modules/iot-bridge/iot-bridge.service.ts` | `getAiForecast` lee por `$queryRaw` parametrizado (solo lectura, `try/catch` seguro) **`analytics.ml_model_metrics`** y **`analytics.demand_forecast_14d`**, manteniendo `horizon_days`, `model_status` (`'active' | 'no_forecast_data_yet'`) y `reorder_suggestions` + `model_metrics`, `forecasts`, `stockout_risk_count`. | Unit PASS (activo + fallback) + Probe en vivo (`200`, `no_forecast_data_yet` en clúster aislado) |
| **BE-04** | P2 | `Dockerfile` | Añadido `apk upgrade --no-cache` en etapa `base` (mismo patrón que dejó `ai-assistant-svc` e `iot-ingestion-svc` en `0/0` en Trivy). Actualizó `busybox` `1.38.0-r9 → 1.38.0-r13` y `musl` `1.2.6-r7 → 1.2.6-r9`. | Imagen `node:24-alpine` **`4/4 healthy`**, `Alpine 3.25.1`, `BusyBox v1.38.0`, `NO_GLOBAL_NPM`, digest `sha256:10acc2f6ba18f734d912459e64b3c18c24b0b1143440f836666ba6375e9ac2af`. Pendiente reescaneo Trivy QA. |
| **BE-05** | P2 | `docs/EXPLAIN_ANALYZE_VIGENTE.md` *(nuevo)* | Capturados en vivo 5 planes **`EXPLAIN (ANALYZE, BUFFERS)`** vigentes sobre PG 18 (`stock_movements`, `inventory_stocks` `FOR UPDATE`, `iot_alerts`, `batches`, `reorder_suggestions`) + nota cross-schema `analytics.*`. | `0.048–0.925 ms` documentados en [`EXPLAIN_ANALYZE_VIGENTE.md`](./EXPLAIN_ANALYZE_VIGENTE.md) |

### 9.2 Evidencia de verificación (`2026-12-31 09:22–09:29 -05:00`)

- **Compilación:** `npm --prefix team-core/backend run build` → `exit 0` (`dist/main.js` = `True`).
- **Unitarias (Jest):** `7/7` suites, **`26/26` tests PASS** (incluye tests nuevos `BE-01`, `BE-02`, `BE-03`).
- **Integración (Supertest vs PG 18 + Redis + RabbitMQ):** `1/1` suite, **`8/8` tests PASS**.
- **Contratos:** `git diff --stat packages/contracts` → vacío (`0` cambios incompatibles).
- **Docker Alpine `4/4 healthy`:** `sha256:10acc2f6ba18f734d912459e64b3c18c24b0b1143440f836666ba6375e9ac2af` (`NO_GLOBAL_NPM`).
- **Probes en vivo (`:4000`):** `health/ready` `200`, `GET /api/v1/ai-tools/forecast` `200`, `POST /api/v1/internal/iot/operational-alert` deduplicado en 2.ª llamada (`deduplicated: true`).
- **Reset no destructivo:** `npm run seed:reset-qa-fixtures` → `qa_fixtures_restored` (`restored: true`).

### 9.3 Estabilidad KPI / `H-05` y soporte a pruebas conjuntas

- **No se alteraron umbrales ni grano** de `KPI-02`, `KPI-05` o `KPI-06` (`RECONCILIACION_KPI_SQL_VS_API.md`) ni el default de `REQUIRE_RECEPTION_DOCUMENT` (`H-05`), a la espera de confirmación ejecutiva del **Líder (Steven Calle)** según `docs-global/MATRIZ_DEPENDENCIAS_Y_DECISIONES.md` §3.
- **Apoyo confirmado de Backend (Dev 1):**
  - **Con Auto 1 (`QA-03` físico `bio-01` + `IOT-02` `R-OPS-04`):** `APR-2027-0042` / `EMP-GER-001` listos y **`BE-01`** ya emite WS `alert.triggered` + dedup Redis para `R-OPS-04`.
  - **Con Auto 2 (IA / Ops):** listo para probar el handshake completo `POST /api/v1/ai/chat` ↔ `ai-assistant-svc:8001/chat` (`< 4 s`), lectura real de `analytics.demand_forecast_14d` (`BE-03`), y Circuit Breaker apagando `:8001`.
- **Fuera del alcance de Dev 1 (Backend):**
  - **Dev 2 (Web/Móvil):** `WEB-01..06` (retest `H-02`/`H-06`, `vitest`, `NEXT_PUBLIC_METABASE_EMBED_URL`, compose `web`) y `MOB-01..06` (APK físico `REQ-QA-07`, `usesCleartextTraffic` solo dev, `expo` audit, FCM).
  - **Auto 1 (IoT/Bio):** `IOT-01..05` (lector físico `bio-01` `QA-03`, `qa:r-ops-04`, ráfaga `iot.*`, cambio `< 60 s`, Trivy `emqx`).
  - **Auto 2 (BI/IA/Ops):** despliegue Cloud HTTPS (`docker-compose.prod.yml` + `Caddyfile`), prueba con LLM externo opcional y evidencias integradas.
  - **Equipo 3 (QA):** reescaneo Trivy de la nueva imagen `node:24-alpine` (`BE-04`), archivo de `EXPLAIN_ANALYZE_VIGENTE.md` (`BE-05`), y retests `QA-03` / `QA-08` / `REQ-QA-07` / `REQ-QA-11`.
  - **Líder:** `GOV-01..05` (`CODEOWNERS`, `origin/develop`, `ci.yml`, decisiones §3 y release tags).

### 9.4 Fila lista para copiar al historial de Equipo 3

```markdown
| 2026-12-31 09:29:56 -05:00 | v1.3 / Dev 1 (Backend) | `BE-01..BE-05` en `fix/backend-audit-be01-be05` (desde `origin/main` `5e1cacc`): dedup Redis + WS `alert.triggered` en `handleOperationalAlert`, paridad `notIn: ['ANULADA', 'COMPENSADA']` en `getAiKpis`, lectura real cross-schema de `analytics.ml_model_metrics`/`demand_forecast_14d` en `getAiForecast` (fallback seguro), `apk upgrade --no-cache` en `Dockerfile` Alpine (`busybox 1.38.0-r13`, digest `sha256:10acc2f6ba18f734d912459e64b3c18c24b0b1143440f836666ba6375e9ac2af`), y `docs/EXPLAIN_ANALYZE_VIGENTE.md` (5 planes PG 18). Cero cambios en `packages/contracts/`. Evidencia: build OK, `26/26` unit, `8/8` integración, `4/4` Alpine healthy, probes `BE-01`/`BE-03` OK. Ver `team-core/backend/docs/PROPUESTAS_A_OTROS_EQUIPOS.md` §9. | Corregido reportado (retest QA / Trivy BusyBox pendientes) |
```



