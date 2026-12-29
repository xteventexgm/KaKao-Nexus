# `team-core/backend/` — API Core Transaccional KAKAO NEXUS

Backend modular construido con **Node.js 24 LTS**, **NestJS 11**, **TypeScript**, **Prisma 6.x**, **PostgreSQL 18 + TimescaleDB**, **Redis 7** y **RabbitMQ**.

> **¿Necesitas saber qué tiene, qué recibe, qué da y cómo funciona el backend?**  
> - [**`docs/BACKEND_GUIDE.md`**](./docs/BACKEND_GUIDE.md) — resumen ejecutivo: los 13 módulos, las 56 rutas REST, ejemplos JSON, eventos WS/SSE/RabbitMQ y contratos.  
> - [**`docs/AI_CONTEXT_AND_ARCHITECTURE.md`**](./docs/AI_CONTEXT_AND_ARCHITECTURE.md) — referencia profunda para devs y sus **IAs**: por qué existe cada archivo, regla `camelCase` vs `snake_case`, los 17 enums Prisma, IDs del seed, todos los DTOs y playbooks copy-paste por sub-equipo.

---

## Decisiones Arquitectónicas Cerradas (Día 1)

### 1. Aislamiento de 3 Esquemas en PostgreSQL 18 + TimescaleDB

La base de datos compartida `kakao_nexus` se divide en **3 esquemas con propiedad estricta** para impedir *drift*, bloqueos o borrados accidentales entre equipos:

| Esquema | Propietario | Contenido | Gestión de DDL |
|---|---|---|---|
| `public` | **Equipo 1 (Backend / Prisma)** | Tablas transaccionales CRM, ERP, SCM, Workflow, Documentos, Auditoría, Outbox e IoT config | `prisma/schema.prisma` + `prisma/migrations/` (`DATABASE_URL` fijado con `?schema=public`) |
| `iot` | **Equipo 2 — Auto 1 (TimescaleDB)** | Hypertables `iot.telemetry_climate`, `iot.telemetry_door_stock`, `iot.biometric_events`, `iot.iot_dead_letter` | Scripts SQL de `team-automation/iot-ingestion-svc` |
| `analytics` | **Equipo 2 — Auto 2 (BI / ML)** | Esquema estrella `analytics.*` para Metabase y pronóstico ML | Scripts ETL/ELT de `team-automation/bi-analytics` |

**Reglas obligatorias:**
1. El bootstrap idempotente de extensión y esquemas reside en [`prisma/init-schemas.sql`](./prisma/init-schemas.sql) (`timescaledb`, `pgcrypto`, `iot`, `analytics`).
2. **Prisma nunca declara modelos de `iot` ni `analytics`**. Toda lectura cross-schema desde NestJS se hace exclusivamente con `prisma.$queryRaw` parametrizado.
3. **Política de migraciones:** `npx prisma migrate dev` solo en local; `npx prisma migrate deploy` obligatorio en CI, staging y Cloud.
4. **Inmutabilidad de migraciones:** nunca editar una migración ya aplicada; crear siempre una nueva.
5. **Regla de volumen PostgreSQL 18:** la imagen `timescale/timescaledb:latest-pg18` exige montar el volumen en **`/var/lib/postgresql`** (sin `/data`). Ya está configurado así en [`docker-compose.dev.yml`](./docker-compose.dev.yml).

### 2. Estándar Node.js 24 LTS (vs. Node 26 local), Gestor y ORM

- **Runtime oficial de Docker y CI:** **Node.js 24 LTS** (`node:24-slim` en `Dockerfile`, `node-version: '24'` en CI y [`.nvmrc`](./.nvmrc) = `24`).
- **Compatibilidad local en Windows:** `package.json` declara `"engines": { "node": ">=24.0.0" }` **sin** `engine-strict` bloqueante para permitir desarrollo en Node 26 si aún no cambiaste de versión.
- **Cambio recomendado a Node 24 LTS con `nvm`:**
  ```powershell
  nvm install 24
  nvm use 24
  where.exe node
  node -v
  ```
- **Gestor:** **npm** • **ORM:** **Prisma 6.x** (`6.19.3`).

### 3. Estrategia Auth OIDC / OAuth 2.0 + JWT Dual

`JwtAuthGuard` soporta validación local (`JWT_SECRET`) **y** fallback a OIDC/JWKS (`OIDC_ISSUER_URL` vía `jose`) cuando exista un proveedor externo activo. Esto desbloquea desde el Día 1 a Web (Next.js 16), Móvil (Expo 57) y `ai-assistant-svc`.

### 4. Regla de Oro Biométrica

El backend **jamás** acepta, persiste ni loguea imágenes o plantillas crudas de huella dactilar. Los contratos `@kakao-nexus/contracts` usan `.strict()` y exigen `template_hash` con formato `^sha256:[a-f0-9]{64}$`.

---

## Arranque Rápido en tu PC (PowerShell)

> El `docker-compose.yml` raíz permanece reservado para Equipo 2 (stack completo). Para desarrollo backend independiente usa `docker-compose.dev.yml`.

```powershell
# 1. Crear archivo local .env (ignorado por Git)
Copy-Item team-core\backend\.env.example team-core\backend\.env

# 2. Si tienes otro proyecto usando 5432/6379/5672/15672, ajusta en team-core/backend/.env:
#    POSTGRES_PORT=5433, REDIS_PORT=6380, RABBITMQ_PORT=5673, RABBITMQ_MGMT_PORT=15673
#    (y actualiza los puertos en DATABASE_URL, REDIS_URL y RABBITMQ_URL)

# 3. Levantar PostgreSQL 18 + TimescaleDB, Redis 7 y RabbitMQ 3.13
docker compose --env-file team-core/backend/.env -f team-core/backend/docker-compose.dev.yml up -d --wait

# 4. Compilar contratos compartidos
npm --prefix packages/contracts install
npm --prefix packages/contracts run build

# 5. Instalar dependencias, generar Prisma Client, migrar y poblar datos demo
cd team-core\backend
npm install
npx prisma generate
npx prisma migrate deploy
npm run seed

# 6. Iniciar API en modo desarrollo
npm run start:dev
```

**Detener los contenedores locales:**
```powershell
docker compose --env-file team-core/backend/.env -f team-core/backend/docker-compose.dev.yml down
```

### URLs y Smoke Test Rápido
- **Swagger / OpenAPI 3.1:** `http://localhost:4000/api/docs`
- **Health Live:** `http://localhost:4000/api/v1/health/live`
- **Health Ready:** `http://localhost:4000/api/v1/health/ready`
- **RabbitMQ Management UI:** `http://localhost:15672` (o `15673` si usas puertos alternos; `kakao_mq` / `dev_only_mq_pass`)

### Usuarios Demo (`seed.ts`)
Contraseña para todos: `KakaoNexusDemo2026!`

| Correo | Rol | Sede | Notas |
|---|---|---|---|
| `admin@aureakakao.ec` | `SUPER_ADMIN` | Global | Reglas dinámicas, usuarios, biometría, auditoría |
| `gerencia@aureakakao.ec` | `GERENTE_GENERAL` | Global | Biometría `EMP-GER-001` vinculada (`bio-01`) |
| `gerente.mch@aureakakao.ec` | `GERENTE_SEDE` | `SEDE-MCH` | Creador de `OC-2027-0042` / `APR-2027-0042` (SoD) |
| `gerente.uio@aureakakao.ec` | `GERENTE_SEDE` | `SEDE-UIO` | Pruebas cross-sede `403` hacia `SEDE-MCH` |
| `bodega.mch@aureakakao.ec` | `OPERADOR_BODEGA` | `SEDE-MCH` | Lotes QR, recepciones SCM |
| `ventas.mch@aureakakao.ec` | `VENDEDOR_CRM` | `SEDE-MCH` | CRM 360°, ventas ERP |
| `auditor@aureakakao.ec` | `AUDITOR` | Global | Solo lectura (`POST/PUT/PATCH/DELETE → 403`) |

---

## Guía de Integración por Sub-Equipo (13 Módulos Completos)

| Destinatario | Qué Consumir / Integrar | Contratos / Endpoints |
|---|---|---|
| **Dev 2 — Web / Móvil** | Login JWT, sedes/bóvedas, CRM 360°, ERP ventas (`FOR UPDATE` + `Idempotency-Key`), lotes QR, SCM OC/recepciones, aprobaciones, documentos SHA-256, dashboard 10 KPIs + 3 drill-downs, reglas dinámicas, WS/SSE y Chaos Simulator | `packages/contracts/openapi.json` • `/api/v1/{auth,sites,crm,erp,scm,approvals,documents,dashboard,rules,chaos}/*` • WS `/realtime` • SSE `/api/v1/realtime/stream` |
| **Auto 1 — IoT / Biometría** | Esquemas MQTT 5.0 (`.strict()` + `sha256:`), esquema BD `iot.*`, 5 endpoints internos (`x-internal-api-key`) y broadcast WS/SSE hacia Digital Twin 2D | `@kakao-nexus/contracts` (`src/mqtt/*`) • `POST /api/v1/internal/{iot/quarantine,biometric/access,approvals/biometric-sign,iot/operational-alert,iot/telemetry-push}` |
| **Auto 2 — BI / IA / Ops** | Tool-Calling verificado (reenviar **JWT del usuario final**), esquema BD `analytics.*`, proxy IA con Circuit Breaker 4s, `Dockerfile` multi-stage Node 24 LTS, OpenTelemetry (`OTEL_EXPORTER_OTLP_ENDPOINT`) y health checks | `GET /api/v1/ai-tools/*` • `POST /api/v1/ai/chat` • `team-core/backend/Dockerfile` • `/api/v1/health/{live,ready}` |
| **Eq. 3 — Docs / QA** | OpenAPI completo, `schema.prisma`, migración SQL (`CHECK` + índice parcial), evidencias `EXPLAIN ANALYZE`, tests unitarios (`15/15`) e integración (`6/6`), y bitácora `403` | `packages/contracts/openapi.json` • `team-docs-qa/qa/evidence/backend-*.md` • `GET /api/v1/audit/logs` |

## Docker Build (Producción — Node.js 24 LTS)
Ejecutar desde la raíz del monorepo `KaKao-Nexus/`:
```powershell
docker build -f team-core/backend/Dockerfile -t kakao-nexus-backend .
```

## Scripts Principales

| Script | Descripción |
|---|---|
| `npm run build` | Compila el backend NestJS (`dist/`) |
| `npm run start:dev` | Inicia en modo watch |
| `npm test` | Pruebas unitarias (Jest) |
| `npm run test:integration` | Pruebas de integración (Supertest) |
| `npm run prisma:validate` | Valida `prisma/schema.prisma` |
| `npm run prisma:generate` | Genera el cliente Prisma |
| `npm run prisma:migrate:deploy` | Aplica migraciones sin riesgo de reset |
| `npm run seed` | Ejecuta `prisma/seed.ts` (usa `--env-file-if-exists=.env`) |
| `npm run openapi:export` | Exporta `packages/contracts/openapi.json` |
