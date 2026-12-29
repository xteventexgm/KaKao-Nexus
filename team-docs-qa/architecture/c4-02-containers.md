# C4 — Nivel 2: Contenedores

**Versión:** 0.1 — diseño objetivo contrastado con main `d2111b42`, 29/12/2026.
**Fuentes:** DOC-01, DOC-02, DOC-03, `team-core/backend/docs/BACKEND_GUIDE.md`, `team-automation/ops/docker-compose.yml`, contratos OpenAPI.

```mermaid
flowchart LR
  U["Personas<br/>Roles y sedes"] --> W
  U --> M
  D["Sensores y lector físico"] -.->|"MQTT 5 / MQTTS objetivo"| E
  subgraph SIG["KAKAO NEXUS"]
    W["Web Next.js 16 / React 19.2"]
    M["Móvil React Native / Expo"]
    API["API NestJS 11<br/>REST / RBAC / SoD"]
    PG[("PostgreSQL 18 + TimescaleDB<br/>public / iot / analytics")]
    R[("Redis 7")]
    Q["RabbitMQ<br/>Eventos y Outbox"]
    E["EMQX<br/>Broker objetivo"]
    ING["Ingesta IoT + reglas<br/>Objetivo"]
    ETL["ETL/ML<br/>Objetivo"]
    BI["Metabase<br/>Contenedor presente; contenido pendiente"]
    AI["AiProvider / Tool Calling<br/>Objetivo"]
    OT["OTel Collector"]
    G["Grafana / Tempo / Loki / Prometheus"]
    W -->|"REST / WS / SSE"| API
    M -->|"REST / WS / SSE"| API
    API -->|"Prisma + SQL parametrizado"| PG
    API -->|"Caché / coordinación"| R
    API -->|"Outbox / AMQP"| Q
    E -.->|"Mensajes validados"| ING
    ING -.->|"Telemetría"| PG
    ING -.->|"Eventos / regla integrada"| API
    Q -.->|"rules.updated / eventos"| ING
    PG -.->|"Carga analítica"| ETL
    ETL -.->|"Modelo estrella"| PG
    PG -.->|"Lectura analytics"| BI
    API -.->|"Proxy IA con timeout"| AI
    AI -.->|"Herramientas REST / JWT"| API
    API -->|"OTLP configurado"| OT
    OT --> G
  end
  AI -.-> L["Proveedor IA intercambiable"]
```

## Estado por contenedor
| Elemento | Estado al corte | Evidencia |
|---|---|---|
| Web, móvil, API | Código disponible; ejecución integrada no verificada por QA | team-core y contracts |
| PostgreSQL, Redis, RabbitMQ | Configuración disponible | compose backend y ops |
| OTel y observabilidad | Configuración disponible | ops/grafana, otel, tempo, loki, prometheus |
| Metabase | Contenedor declarado; modelo/3 drill-downs pendientes | ops/docker-compose.yml |
| Broker EMQX, ingesta, dispositivos | Diseño objetivo; carpetas sin implementación en baseline | team-automation |
| ETL, ML, IA | Diseño objetivo; pendientes de integración verificable | team-automation |

Las líneas discontinuas distinguen conexiones objetivo pendientes de comprobación o integración. No confundir el puente IoT implementado en API con ingesta MQTT operacional. La nube y los puertos finales se documentarán en despliegue tras recibir la configuración definitiva.
