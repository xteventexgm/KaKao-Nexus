# C4 — Nivel 3: Componentes del backend y de la ingesta IoT

**Estado:** revisión estática, 29/12/2026. Base Core `d2111b42` (main).
**Método:** revisión de `team-core/backend/src/app.module.ts`, controladores, servicios y contratos. El mapa de ingesta representa diseño objetivo; aún no se confirma su estructura de código ni despliegue.

## A. API NestJS — componentes reales identificados

```mermaid
flowchart TB
  C["Web / móvil"]
  I["Ingesta IoT (objetivo)"]
  X["Servicio IA (objetivo)"]
  subgraph API["Contenedor: Backend NestJS 11"]
    direction TB
    GW["REST /api/v1<br/>Validación, guards de JWT, rol y sede, rate limit, trace_id"]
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
    DB["PrismaService + SQL parametrizado"]
    OUT["Outbox Worker + Invoice Consumer"]
    RC["Redis Service"]
    GW --> AU & CRM & ERP & SCM & AP & DOC & IO & RULE & AI & CHAOS & AUD
    IO --> AP
    AP --> AUD
    ERP & SCM & DOC & IO & AU & CRM & RULE & CHAOS & AUD --> DB
    ERP & SCM --> RC
    OUT --> DB
    AI --> RC
  end
  C -->|"HTTPS/REST; recibe WS/SSE"| GW
  I -.->|"API interna con x-internal-api-key"| IO
  AI -.->|"Solicitud con JWT de usuario"| X
  X -.->|"GET /ai-tools/* autorizado"| GW
  DB --> PG[("PostgreSQL + TimescaleDB")]
  RC --> R[("Redis")]
  OUT <--> RM["RabbitMQ"]
```

El API presenta un módulo NestJS `iot-bridge` que contiene controladores de integración, dashboard, herramientas IA y gateway en tiempo real; no es equivalente a un servicio de ingesta MQTT operativo. Las conexiones hacia servicios externos se representan como objetivo.

## B. Servicio IoT — diseño del componente por confirmar

```mermaid
flowchart LR
  S["Sensores / lector bio-01"] -.->|"MQTT 5; QoS según evento"| B["EMQX"]
  subgraph ING["Contenedor objetivo: iot-ingestion-svc"]
    direction LR
    SUB["Suscripción MQTT"] --> VAL["Validación esquema, rango, timestamp, identidad"]
    VAL --> DEDUP["Deduplicación / replay"]
    DEDUP --> STORE["Persistencia temporal"]
    DEDUP --> RULE["Evaluador de reglas"]
    VAL -.-> DL["Rechazos / dead-letter"]
    RULE --> CALL["Adaptador API Core / eventos"]
    UPD["Actualización dinámica de reglas"] --> RULE
  end
  B -.-> SUB
  STORE -.-> P[("PostgreSQL esquema iot")]
  DL -.-> P
  CALL -.-> CORE["Core: cuarentena, acceso, firma, alertas y telemetría"]
  MQ["RabbitMQ: rules.updated"] -.-> UPD
```

## C. Puntos de integración

| Interfaz | Ruta/contrato Core | Estado |
|---|---|---|
| Excursión climática | POST `/api/v1/internal/iot/quarantine` | Handler Core identificado; ingesta MQTT pendiente |
| Acceso biométrico | POST `/api/v1/internal/biometric/access` | Handler Core identificado; hardware pendiente de prueba |
| Firma biométrica | POST `/api/v1/internal/approvals/biometric-sign` | Handler, validación y SoD identificados |
| Alerta puerta/tolva | POST `/api/v1/internal/iot/operational-alert` | Handler Core identificado |
| Telemetría UI | POST `/api/v1/internal/iot/telemetry-push`; WS/SSE | Gateway/Core disponible estáticamente |
| Herramientas IA | GET `/api/v1/ai-tools/*`; POST `/api/v1/ai/chat` | Proxy y endpoints disponibles; servicio IA pendiente |
| Actualizar regla | PATCH `/api/v1/rules/{code}`; `rules.updated` | Core disponible; consumo dinámico pendiente |

Validar con Auto 1: implementación real de ingesta, nombres de componentes, tópicos/ACL/QoS, tratamiento de mensajes inválidos y duplicados. Validar con Auto 2: consumo analítico, IA y observabilidad.
