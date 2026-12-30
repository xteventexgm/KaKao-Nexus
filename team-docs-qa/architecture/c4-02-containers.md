# C4 — Nivel 2: Contenedores

**Versión 0.2 — candidato c6f2361, 30/12/2026.** Web d2111b4 (mismo árbol Web); resultados de integración local, no despliegue final. DOC-01/02/03/04, Compose, código Core e ingesta.

```mermaid
flowchart LR
  U["Personas<br/>Roles y sedes"] --> W
  U -.-> M
  D["Sensor simulado env-02"] -->|"MQTT 5 / MQTTS"| E
  F["Lector físico bio-01 / otros dispositivos"] -.-> E
  subgraph SIG["KAKAO NEXUS"]
    W["Web Next.js 16 / React 19.2"]
    M["Móvil React Native / Expo: pendiente retest"]
    API["API NestJS 11<br/>REST / RBAC / SoD"]
    PG[("PostgreSQL 18 + TimescaleDB<br/>public / iot / analytics (vacío)")]
    R[("Redis 7")]
    Q["RabbitMQ<br/>Eventos y Outbox"]
    E["EMQX 5.8.4<br/>ACL / TLS / QoS"]
    ING["Ingesta IoT Node 24<br/>Validación, dedup, reglas"]
    ETL["ETL/ML: objetivo"]
    BI["Metabase: perfil declarado"]
    AI["AiProvider / Tool Calling: objetivo"]
    OT["OTel Collector"]
    G["Grafana / Tempo / Loki / Prometheus"]
    W -->|"REST; WS/SSE en diseño"| API
    M -.-> API
    API -->|"Prisma + SQL parametrizado"| PG
    API -->|"Caché / coordinación"| R
    API -->|"Outbox / AMQP"| Q
    E -->|"MQTT"| ING
    ING -->|"Telemetría"| PG
    ING -->|"Dedup message_id"| R
    ING -->|"API interna: cuarentena"| API
    Q -->|"rules.updated: código identificado"| ING
    PG -.->|"Carga analítica"| ETL
    ETL -.->|"Modelo estrella"| PG
    PG -.->|"Lectura analytics"| BI
    API -.->|"Proxy IA con timeout"| AI
    AI -.->|"Herramientas REST / JWT"| API
    API -->|"OTLP trazas, métricas y logs"| OT
    ING -->|"OTel: instrumentación en código"| OT
    OT --> G
  end
  AI -.-> L["Proveedor IA intercambiable"]
```

## Estado por contenedor

| Elemento | Estado y alcance | Evidencia |
|---|---|---|
| Web y API | QA-01 venta y QA-02 visual PASS, tablero 10 tarjetas; H-02 sin datos pendiente | [QA-01](../qa/evidence/QA-01-web-sale-c6f2361.json), [tablero](../qa/evidence/web-dashboard-c6f2361.json) |
| PostgreSQL, Redis, RabbitMQ | Core listo; facturación, consistencia, restauración local | [QA-10](../qa/evidence/QA-10-local-restore-dbeb70288d5648fcb3105b71b0d16df7.json) |
| EMQX, ingesta | MQTT 5 TLS/ACL y QoS 0/1/2; clima simulado, dedup, cuarentena y DB | [QA-02/09](../qa/retest-iot-c6f2361.md) |
| OTel / observabilidad | Core 201/403 correlacionados Tempo/Loki y métricas HTTP; tres consultas Grafana requieren ajuste | [venta/traza](../qa/evidence/retest-sale-otel-followup-c6f2361.json), [Grafana](../qa/evidence/retest-grafana-c6f2361.json) |
| Móvil, lector físico | Código/dispositivo objetivo; faltan evidencia de APK y firma real | QA-03 pendiente |
| ETL, ML, Metabase, IA | Meta de la guía; analytics sin tablas en restore, carpetas BI/IA sin servicio implementado en c6f2361 | [QA-10](../qa/evidence/QA-10-local-restore-dbeb70288d5648fcb3105b71b0d16df7.json) |

Líneas sólidas: relación de código o ejecución local identificada, no cada conexión certificada. Discontinuas: objetivo o retest pendiente. El reload dinámico, WS/SSE durante publicación, hardware, APK y OTel de ingesta no se declaran validados de extremo a extremo. No hay segunda instancia PostgreSQL en el entorno integrado.
