# Guía Completa de `team-automation/ops/` — KAKAO NEXUS

> **Autor / Responsable:** Equipo 2 — Automatizador 2 (BI, IA, DevOps & Cloud)  
> **Rama:** `feat/ai-bi-ops-cortex`  
> **Fecha de verificación en vivo:** 28 de diciembre de 2026  
> **Ámbito:** Aislado completamente dentro de `team-automation/ops/` (sin modificar archivos de Equipo 1, Auto 1, Equipo 3 ni `packages/contracts/`).

Esta guía responde de forma directa las 4 preguntas clave sobre todo lo que se ha construido en `ops/`: **qué tiene**, **qué recibe**, **qué da** y **cómo funciona por dentro**.

---

## 1. ¿Qué TIENE `team-automation/ops/`?

### 1.1 Inventario de Archivos

| Ruta | Tipo | Propósito |
|---|---|---|
| `docker-compose.yml` | Compose v2 (perfiles) | Orquesta los 9 contenedores divididos en perfil base, `observability` y `bi` |
| `.env.example` | Plantilla de entorno | Variables de puertos, credenciales dev y zona horaria (`America/Guayaquil`). *Nunca se sube `.env` real* |
| `postgres/init-schemas.sql` | SQL idempotente | Activa `timescaledb` y `pgcrypto`, y crea los esquemas `iot` y `analytics` (alineado con `team-core/backend`) |
| `otel/otel-collector-config.yaml` | Config OTel Collector | Pipelines OTLP para trazas, métricas y logs + extensión `health_check` + métricas internas en `0.0.0.0:8888` |
| `prometheus/prometheus.yml` | Config Prometheus | Scrape cada `15 s` de Prometheus, OTel Collector (`:8889` y `:8888`), Tempo y Loki (+ placeholders comentados para futuros servicios) |
| `loki/loki-config.yaml` | Config Loki 3.3 | Almacenamiento local TSDB v13, retención `168 h` (7 días), soporte `allow_structured_metadata: true` e ingesta OTLP |
| `tempo/tempo.yaml` | Config Tempo 2.6 | Receptores OTLP gRPC (`:4317`) y HTTP (`:4318`), almacenamiento local, retención `168 h` (7 días) |
| `grafana/provisioning/datasources/datasources.yml` | Provisioning Grafana | Registra automáticamente `Prometheus` (default), `Tempo` y `Loki` con correlación cruzada por `trace_id` |
| `grafana/provisioning/dashboards/dashboards.yml` | Provisioning Grafana | Apunta Grafana a `/var/lib/grafana/dashboards` dentro de la carpeta **KAKAO NEXUS** |
| `grafana/dashboards/kakao-nexus-overview.json` | Dashboard Grafana | Tablero inicial **KAKAO NEXUS — Salud & OpenTelemetry** (`uid: kakao-nexus-overview`) |
| `scripts/backup.sh` | Script Bash | Respaldo binario `pg_dump -Fc` hacia `./backups/` (sin flag `-t` para no corromper el binario) |
| `scripts/restore-test.sh` | Script Bash | Restaura un `.dump` en base temporal, valida esquemas y compara conteos de filas antes de borrarla |
| `README.md` | Guía rápida | Comandos de arranque, tabla de puertos y conexión OTel del backend |

### 1.2 Los 9 Contenedores, Imágenes y Volúmenes

| Contenedor | Imagen | Perfil | Volumen persistente |
|---|---|---|---|
| `kakao-postgres` | `timescale/timescaledb:latest-pg18` | *(base)* | `kakao_pgdata` |
| `kakao-redis` | `redis:7-alpine` | *(base)* | `kakao_redisdata` |
| `kakao-rabbitmq` | `rabbitmq:3.13-management-alpine` | *(base)* | `kakao_mqdata` |
| `kakao-otel-collector` | `otel/opentelemetry-collector-contrib:0.114.0` | `observability` | *(stateless)* |
| `kakao-tempo` | `grafana/tempo:2.6.1` | `observability` | `kakao_tempodata` |
| `kakao-loki` | `grafana/loki:3.3.2` | `observability` | `kakao_lokidata` |
| `kakao-prometheus` | `prom/prometheus:v3.0.1` | `observability` | `kakao_promdata` |
| `kakao-grafana` | `grafana/grafana:11.4.0` | `observability` | `kakao_grafanadata` |
| `kakao-metabase` | `metabase/metabase:latest` | `bi` | `kakao_metabasedata` |

- **Red Docker:** `kakao-nexus-net` (`bridge`), compartida para que `backend`, `web`, `emqx`, `iot-ingestion-svc` y `ai-assistant-svc` se conecten por nombre de servicio.
- **Esquemas PostgreSQL creados:** `public` (Equipo 1 / Core), `iot` (Equipo 2 / Auto 1) y `analytics` (Equipo 2 / Auto 2).
- **Extensiones PostgreSQL activadas:** `timescaledb` y `pgcrypto`.

---

## 2. ¿Qué RECIBE?

| Entrada | Destino | Formato / Contrato | Uso |
|---|---|---|---|
| Variables de entorno (`.env` opcional) | `docker-compose.yml` | Claves definidas en `.env.example` | Puertos, credenciales dev, `TZ=America/Guayaquil` |
| Telemetría OTLP gRPC | `otel-collector:4317` | OTLP/gRPC (protobuf) | Trazas, métricas y logs de servicios Node/Python |
| Telemetría OTLP HTTP | `otel-collector:4318` | `POST /v1/traces`, `/v1/metrics`, `/v1/logs` | Usado por `team-core/backend/src/instrumentation.ts` (`OTEL_EXPORTER_OTLP_ENDPOINT`) |
| Métricas Scrape (pull) | `prometheus` | HTTP `/metrics` cada `15 s` | Recolecta métricas de `otel-collector:8889`, `otel-collector:8888`, `tempo:3200`, `loki:3100`, `prometheus:9090` |
| Tráfico transaccional / colas | `postgres:5432`, `redis:6379`, `rabbitmq:5672` | SQL, Redis RESP, AMQP 0-9-1 | Persistencia, caché KPI/idempotencia/dedup y mensajería Outbox |
| Archivo `.dump` (`-Fc`) | `scripts/restore-test.sh <ruta.dump>` | PostgreSQL custom archive binario | Validación automatizada de restauración en base temporal |
| Conexión SQL de solo lectura *(futuro)* | `metabase` | PostgreSQL (`analytics.*`) | Alimentar dashboards y drill-downs gerenciales |

---

## 3. ¿Qué DA (expone)?

### 3.1 Puertos y Endpoints Públicos Locales (sin colisiones)

| Servicio | Host / URL | Propósito / Acceso |
|---|---|---|
| PostgreSQL 18 + TimescaleDB | `localhost:5432` | `postgresql://kakao_app:dev_only_local_pass@localhost:5432/kakao_nexus` *(cambiar en prod)* |
| Redis 7 | `localhost:6379` | `redis://:dev_only_redis_pass@localhost:6379` *(cambiar en prod)* |
| RabbitMQ AMQP | `localhost:5672` | `amqp://kakao_mq:dev_only_mq_pass@localhost:5672` *(cambiar en prod)* |
| RabbitMQ Management UI | `http://localhost:15672` | Inspección de exchanges, colas y DLQ (`kakao_mq` / `dev_only_mq_pass`) |
| OTel Collector (gRPC / HTTP) | `localhost:4317` / `localhost:4318` | Ingesta OTLP (en red interna usar `http://otel-collector:4318`) |
| OTel Collector (Métricas app) | `http://localhost:8889/metrics` | Métricas de aplicaciones convertidas con namespace `kakao_nexus` |
| OTel Collector (Health) | `http://localhost:13133` | `200 {"status":"Server available"}` |
| Tempo | `http://localhost:3200/ready` | `200 ready` — API de consulta de trazas |
| Loki | `http://localhost:3100/ready` | `200 ready` — API de consulta e ingesta OTLP (`/otlp`) |
| Prometheus | `http://localhost:9090/-/ready` | `200 Prometheus Server is Ready.` — UI y API de métricas |
| Grafana | `http://localhost:3002` | `admin` / `dev_only_grafana_pass` — Datasources `prometheus`, `tempo`, `loki` + tablero `kakao-nexus-overview` |
| Metabase OSS | `http://localhost:3001` | `GET /api/health` → `200 {"status":"ok"}` — UI de BI |

> Puertos respetados y libres para otros equipos: `3000` (Web Next.js), `4000` (Backend NestJS), `8001` (`ai-assistant-svc`), `8081` (Expo), `1883`/`8883` (EMQX Auto 1).

### 3.2 Artefactos de Operación
- **Respaldo:** `./backups/kakao_nexus_YYYYMMDD_HHMMSS.dump` (generado por `scripts/backup.sh`, ignorado por `.gitignore`).
- **Correlación automática en Grafana:**
  - `Loki → Tempo`: `derivedFields` extrae `trace_id` / `traceId` (16–32 hex o UUID 36 chars) desde los logs y enlaza a la traza en Tempo.
  - `Tempo → Loki` y `Tempo → Prometheus`: `tracesToLogsV2` y `tracesToMetrics` configurados automáticamente.
- **Tablero base en Grafana (`uid: kakao-nexus-overview`):** 6 paneles con estado de targets (`up`), spans aceptados/exportados por minuto, logs aceptados por minuto y spans rechazados.

---

## 4. ¿Cómo FUNCIONA por dentro?

### 4.1 Arquitectura de Observabilidad e Infraestructura Base

```mermaid
flowchart LR
    subgraph APPS["Servicios Futuros (red kakao-nexus-net)"]
        BE["backend (NestJS :4000)"]
        AI["ai-assistant-svc (:8001)"]
        ING["iot-ingestion-svc (Auto 1)"]
    end

    subgraph BASE["Perfil base"]
        PG[("postgres-timescale :5432\n(public / iot / analytics)")]
        RD[("redis :6379")]
        MQ[["rabbitmq :5672 / :15672"]]
    end

    subgraph OBS["Perfil observability"]
        OTEL["otel-collector\n(:4317 / :4318 / :8888 / :8889)"]
        TEMPO[("tempo :3200\n(trazas)")]
        LOKI[("loki :3100\n(logs OTLP)")]
        PROM[("prometheus :9090\n(métricas)")]
        GRAF["grafana :3002"]
    end

    subgraph BI["Perfil bi"]
        MB["metabase :3001"]
    end

    BE & AI & ING -->|"OTLP HTTP :4318 / gRPC :4317"| OTEL
    OTEL -->|"OTLP gRPC"| TEMPO
    OTEL -->|"OTLP HTTP /otlp"| LOKI
    PROM -->|"scrape :8889 y :8888"| OTEL
    PROM -->|"scrape :3200 y :3100"| TEMPO & LOKI
    GRAF --> PROM & TEMPO & LOKI
    BE --> PG & RD & MQ
    MB -.->|"SELECT analytics.*"| PG
```

### 4.2 Decisiones Técnicas y Flujos Internos

1. **Perfiles modulares de Docker Compose:**
   - Permite levantar solo `base` si se desarrolla sin necesitar BI/Grafana, sumar `--profile observability` para trazabilidad distribuida, o sumar `--profile bi` para Metabase.
   - `metabase` espera a que `postgres-timescale` pase su healthcheck (`condition: service_healthy`) antes de arrancar.
2. **Bootstrap autónomo de PostgreSQL (`init-schemas.sql`):**
   - Al crearse el volumen `kakao_pgdata` por primera vez, PostgreSQL ejecuta `01-init-schemas.sql`, habilita `timescaledb` y `pgcrypto`, y crea los esquemas `iot` y `analytics`. Así `ops/` no depende de que `feat/core-complete` esté mergeado.
3. **Pipeline OpenTelemetry:**
   - Todos los datos pasan por `memory_limiter` (`256 MiB`, spike `64 MiB`) y `batch` (`timeout: 2s`, `send_batch_size: 512`) antes de exportarse.
   - **Ajuste aplicado en `0.114.0`:** por defecto `otelcol-contrib` enlazaba sus métricas internas (`:8888`) solo a `localhost`, impidiendo el scrape desde Prometheus. Se fijó `service.telemetry.metrics.address: "0.0.0.0:8888"`, dejando `5/5` targets en `up`.
4. **Respaldo y Restauración (`backup.sh` / `restore-test.sh`):**
   - `backup.sh` ejecuta `docker exec` **sin** `-t` (pseudo-TTY) para evitar que se corrompa el stream binario de `pg_dump -Fc`.
   - `restore-test.sh` crea una base temporal (`kakao_restore_check_<epoch>`), restaura con `pg_restore`, comprueba que existan los esquemas `public`, `iot` y `analytics`, y compara conteos de `public.sales_orders`, `public.batches` e `iot.telemetry_climate` solo si ya fueron creadas (no falla antes de las migraciones). Al salir ejecuta `DROP DATABASE` mediante `trap cleanup EXIT`.
   - Ambos scripts usan saltos de línea `LF` para ejecutarse sin problemas en Linux, WSL o Git Bash.

### 4.3 Evidencia de Verificación en Vivo (28 Dic 2026)

- **Validación estática:** `JSON OK` (`kakao-nexus-overview.json`), `YAML OK: 7 files`, `docker compose config --quiet` → `COMPOSE CONFIG OK`.
- **Contenedores levantados:** `9/9` arriba; `kakao-postgres`, `kakao-redis`, `kakao-rabbitmq`, `kakao-prometheus`, `kakao-grafana` y `kakao-metabase` en estado `healthy`.
- **Endpoints HTTP verificados (`200`):**
  - `http://localhost:13133` → `{"status":"Server available",...}`
  - `http://localhost:3002/api/health` → `{"database":"ok","version":"11.4.0",...}`
  - `http://localhost:9090/-/ready` → `Prometheus Server is Ready.`
  - `http://localhost:3100/ready` → `ready`
  - `http://localhost:3200/ready` → `ready`
  - `http://localhost:3001/api/health` → `{"status":"ok"}`
- **PostgreSQL verificado:** esquemas `analytics`, `iot`, `public` y extensiones `pgcrypto`, `timescaledb` presentes.
- **Prometheus targets:** `5/5` en `up` (`loki`, `tempo`, `prometheus`, `otel-collector-apps`, `otel-collector-internal`).
- **Grafana provisioning:** datasources `Loki (uid=loki)`, `Prometheus (uid=prometheus, default=true)`, `Tempo (uid=tempo)` y dashboard `kakao-nexus-overview` cargados automáticamente.
