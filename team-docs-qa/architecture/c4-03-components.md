# C4 — Nivel 3: Componentes del backend y de la ingesta IoT

**Estado:** revisión de código integrado `c6f2361`, 30/12/2026; prueba local selectiva.
**Método:** revisión de `team-core/backend/src/app.module.ts`, controladores, servicios y contratos. Ingesta contrastada con `iot-ingestion-svc/src` y pruebas QA-02/09. No se validan todas las reglas ni hardware.

## A. API NestJS — componentes reales identificados

```mermaid
flowchart TB
  C["Web / móvil"]
  I["Ingesta IoT (local verificada)"]
  X["Servicio IA (objetivo)"]
  subgraph API["Contenedor: Backend NestJS 11"]
    direction TB
    GW["REST /api/v1<br/>Middleware trace_id antes de guards; JWT, rol, sede, DTO, rate limit"]
    AU["Auth + Sites<br/>Identidad, sedes, usuarios, bóvedas"]
    CRM["CRM<br/>Clientes, oportunidades, historial"]
    ERP["ERP<br/>Lotes, ventas, kardex, facturas, idempotencia"]
    SCM["SCM<br/>Compras, proveedores, recepciones y sugerencias"]
    AP["Approvals<br/>Workflow, estados, SoD, firma"]
    DOC["Documents<br/>MIME y hash SHA-256"]
    IO["IoT Bridge<br/>API interna, alertas, dashboard, ai-tools y WS/SSE"]
    RULE["Rules<br/>Reglas y evento rules.updated"]
    AI["AI Proxy<br/>Circuit Breaker y timeout"]
    CHAOS["Chaos + Health<br/>Escenarios de demo y readiness"]
    AUD["Audit<br/>Registro de eventos / decisiones"]
    ALERT["Alerts<br/>Alertas persistentes"]
    DB["PrismaService + SQL parametrizado"]
    OUT["Outbox Worker + Invoice Consumer"]
    RC["Redis Service"]
    GW --> AU & CRM & ERP & SCM & AP & DOC & IO & RULE & AI & CHAOS & AUD & ALERT
    IO --> AP
    AP --> AUD
    ERP & SCM & DOC & IO & AU & CRM & RULE & CHAOS & AUD --> DB
    ERP & SCM --> RC
    OUT --> DB
    AI --> RC
  end
  C -->|"HTTPS/REST; recibe WS/SSE"| GW
  I -->|"API interna con x-internal-api-key"| IO
  AI -.->|"Solicitud con JWT de usuario"| X
  X -.->|"GET /ai-tools/* autorizado"| GW
  DB --> PG[("PostgreSQL + TimescaleDB")]
  RC --> R[("Redis")]
  OUT <--> RM["RabbitMQ"]
```

Core incluye `iot-bridge`, `alerts` y middleware `TraceIdMiddleware` antes de guards; H-07 se comprobó. La ingesta MQTT es un servicio independiente y su puente de cuarentena fue verificado en local. Auth incluye registro de push tokens y existe adaptador Expo en RabbitMQ; no se ha probado push móvil.

## B. Servicio IoT — componentes identificados en código y alcance probado

```mermaid
flowchart LR
  S["Sensor clima simulado"] -->|"MQTT 5"| B["EMQX"]
  H["Lector bio-01 y otros dispositivos físicos"] -.-> B
  subgraph ING["Contenedor: iot-ingestion-svc"]
    direction LR
    SUB["Suscripción MQTT"] --> VAL["Validación esquema, rango, timestamp, identidad"]
    VAL --> DEDUP["Deduplicación / replay"]
    DEDUP --> STORE["Persistencia temporal"]
    STORE --> RULE["Evaluador de reglas (excepto tardíos)"]
    VAL --> DL["Rechazos / dead-letter"]
    RULE --> CALL["Adaptador API Core / eventos"]
    UPD["Actualización dinámica de reglas"] --> RULE
  end
  B --> SUB
  STORE --> P[("PostgreSQL esquema iot")]
  DL --> P
  CALL --> CORE["Core: cuarentena, acceso, firma, alertas y telemetría"]
  MQ["RabbitMQ: rules.updated"] -.-> UPD
```

## C. Puntos de integración

| Interfaz | Ruta/contrato Core | Estado |
|---|---|---|
| Excursión climática | POST `/api/v1/internal/iot/quarantine` | PASS local QA-02: clima simulado y cuarentena |
| Acceso biométrico | POST `/api/v1/internal/biometric/access` | Handler Core identificado; hardware pendiente de prueba |
| Firma biométrica | POST `/api/v1/internal/approvals/biometric-sign` | Handler, validación y SoD identificados; QA-03 físico pendiente |
| Alerta puerta/tolva | POST `/api/v1/internal/iot/operational-alert` | Handler Core identificado |
| Telemetría UI | POST `/api/v1/internal/iot/telemetry-push`; WS/SSE | Gateway/Core disponible estáticamente |
| Herramientas IA | GET `/api/v1/ai-tools/*`; POST `/api/v1/ai/chat` | Proxy y endpoints disponibles; servicio IA pendiente |
| Actualizar regla | PATCH `/api/v1/rules/{code}`; `rules.updated` | Core y suscriptor RabbitMQ identificados; retest de recarga dinámica pendiente |

Archivos: `main.ts` (MQTT+health), `pipeline/ingestion-pipeline.ts`, `dedup/redis-dedup.ts`, `db/iot-repository.ts`, `rules/rule-engine.ts`, `bridge/core-bridge-client.ts`, `infra/rabbitmq-rules.ts`, `instrumentation.ts`. QA-09 verificó transporte, tardíos, duplicados y dead letter; QA-02 verificó regla climática y efectos de Core. R-BIO-02/03 físicos, puerta/tolva, recarga y telemetría en vivo de UI requieren evidencia específica. [Detalle](../qa/retest-iot-c6f2361.md).
