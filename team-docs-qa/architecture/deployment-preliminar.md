# Despliegue — entorno local comprobado y objetivo final

**Corte:** 30/12/2026. **Candidato:** c6f2361; estado local verificado en pruebas anteriores, entorno apagado al guardar checkpoint. No es Cloud final. La VPN acordada sigue como alternativa de integración, no validada con Android.

## A. Host QA local (Windows / Docker Desktop con WSL)

```mermaid
flowchart LR
  QA["Navegador / Playwright / k6"] -->|"127.0.0.1:3003"| WEB["Next.js · snapshot d2111b4"]
  TEL["Android / APK"] -.->|"LAN/VPN o HTTPS por confirmar"| WEB
  SENSOR["Sensor simulado"] -->|"MQTTS :18883"| EMQX
  BIO["bio-01 físico"] -.-> EMQX
  subgraph DOCKER["Docker Desktop · redes aisladas kakao-qa-c6f2361"]
    API["Core NestJS :4002 host / :4000 interno"]
    PG[("PostgreSQL :15434 host / :5432 interno")]
    R[("Redis :26379 host / :6379 interno")]
    Q["RabbitMQ :5674 / :5672 interno"]
    EMQX["EMQX :11883 / :18883 / :18084 host"]
    ING["Ingesta :4012 host"]
    OT["OTel Collector / Tempo / Loki / Prometheus / Grafana"]
    API --> PG & R & Q
    EMQX --> ING
    ING --> PG & R & API
    Q --> ING
    API --> OT
    ING --> OT
  end
  WEB -->|"REST :4002"| API
```

Los cuatro proyectos Compose locales `kakao-qa-c6f2361-ops`, `-core`, `-emqx`, `-ingestion` usan una sola instancia PG y red externa local QA. Se usaron overrides en copia aislada, no pertenecen a main. Web corre fuera de Docker, con URL API loopback. TLS/ACL MQTT probado; ajuste local de healthcheck EMQX documentado. No equivale a configuración definitiva de Ops ni a red accesible de otros equipos.

| Servicio | Puertos del QA local (host) | Estado |
|---|---|---|
| Web / API | 3003 / 4002 | QA-01/02 verificados |
| PostgreSQL / Redis | 15434 / 26379 | Privados loopback, restore probado |
| RabbitMQ | 5674 / 15674 consola | Privados loopback |
| EMQX | 11883 MQTT / 18883 MQTTS / 18084 dashboard | QA-09 permitido y negativo |
| Ingesta | 4012 | Health y reglas, QA-02/09 |
| Observabilidad | 3002 Grafana; 4317/4318 OTLP; resto según Compose local | Core señales correlacionadas; paneles pendientes |
| BI / IA | Perfil Metabase declarado 3001; IA objetivo 8001 | No validados |

[Manual de instalación](../manuals/install-deploy.md) · [Pruebas IoT](../qa/retest-iot-c6f2361.md) · [Restore](../qa/evidence/QA-10-local-restore-dbeb70288d5648fcb3105b71b0d16df7.json). No asumir que Android participa en Radmin VPN. No exponer BD/Redis/RabbitMQ o dashboards; conservar secretos y certificados locales fuera del repo.

## B. Objetivo final (DOC-01, DOC-04; pendiente confirmado por Ops/líder)

```mermaid
flowchart LR
  U["Usuarios web / Android"] -.->|"HTTPS"| P["Proxy inverso TLS / VPS"]
  D["Dispositivos y lector físico"] -.->|"MQTTS + ACL"| E
  subgraph CLOUD["Host objetivo — Docker Compose"]
    P -.-> W["Web"]
    P -.-> A["Backend API"]
    E["EMQX"] -.-> I["Ingesta IoT"]
    I -.-> A
    W -.-> A
    A -.-> PG[("PostgreSQL + TimescaleDB / volumen")]
    A -.-> R[("Redis")]
    A -.-> Q["RabbitMQ"]
    PG -.-> BI["ETL / Metabase / ML"]
    A -.-> AI["Servicio IA"]
    A & I & AI -.-> O["OTel, Grafana, logs/trazas"]
    PG -.-> BK["Backups y restauración"]
  end
```

Cloud HTTPS, URL, proxy, certificados, red/firewall, APK real, servicios BI/IA y procedimiento de respaldo de Ops pendientes de aprobación y evidencia. Puertos objetivo según configuración final de Ops; 443 HTTPS y 8883 MQTTS si se autoriza acceso desde dispositivos remotos; infraestructura interna no pública. No tratar QA local como cumplimiento final.
