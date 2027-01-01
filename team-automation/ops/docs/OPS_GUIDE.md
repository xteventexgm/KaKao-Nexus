# Guía Completa de `team-automation/ops/` — KAKAO NEXUS

> **Autor / Responsable:** Equipo 2 — Automatizador 2 (BI, IA, DevOps & Cloud)  
> **Rama:** `feat/ai-bi-ops-cortex`  
> **Última actualización documental:** 31 de diciembre de 2026 (alineado con `origin/main` `7ca2c50`: PR #1–#4 y #6–#18 mergeados, incluyendo `OPS-01` y Core `BE-01..BE-05`)  
> **Última verificación en vivo:** 31 de diciembre de 2026 (local `13/13` + **Cloud HTTPS/MQTTS `15/15` en Oracle Cloud `us-ashburn-1`** sobre `kakao-nexus.duckdns.org` con TLS real Let's Encrypt en `443` y `8883`)  
> **Ámbito:** Aislado completamente dentro de `team-automation/ops/` (sin modificar archivos de Equipo 1, Auto 1, Equipo 3 ni `packages/contracts/`).

Esta guía responde de forma directa las 4 preguntas clave sobre todo lo que se ha construido en `ops/`: **qué tiene**, **qué recibe**, **qué da** y **cómo funciona por dentro**.

---

## 1. ¿Qué TIENE `team-automation/ops/`?

### 1.1 Inventario de Archivos

| Ruta | Tipo | Propósito |
|---|---|---|
| `docker-compose.prod.yml` + `caddy/Caddyfile` | Override Cloud HTTPS | Proxy inverso Caddy 2 con TLS automático (`80`/`443` → `web:3000`, `backend:4000`, `metabase:3000`) sobre `kakao-nexus-net` (`OPS-01`) |
| `docker-compose.yml` | Compose v2 (perfiles) | Orquesta los 9 contenedores divididos en perfil base, `observability` y `bi` |
| `.env.example` | Plantilla de entorno | Variables de puertos, credenciales obligatorias (`CHANGE_ME_*`, cero defaults embebidos tras limpieza GitGuardian) y zona horaria (`America/Guayaquil`). *Nunca se sube `.env` real* |
| `postgres/init-schemas.sql` | SQL idempotente | Activa `timescaledb` y `pgcrypto`, y crea los esquemas `iot` y `analytics` (alineado con `team-core/backend`) |
| `otel/otel-collector-config.yaml` | Config OTel Collector | Pipelines OTLP para trazas, métricas y logs + extensión `health_check` + métricas internas en `0.0.0.0:8888` |
| `prometheus/prometheus.yml` | Config Prometheus | Scrape cada `15 s` de Prometheus, OTel Collector (`:8889` y `:8888`), Tempo y Loki. Documenta estrategia **OTLP push sin doble scrape** (`REQ-QA-10`) |
| `loki/loki-config.yaml` | Config Loki 3.3 | Almacenamiento local TSDB v13, retención `168 h` (7 días), soporte `allow_structured_metadata: true` e ingesta OTLP |
| `tempo/tempo.yaml` | Config Tempo 2.6 | Receptores OTLP gRPC (`:4317`) y HTTP (`:4318`), almacenamiento local, retención `168 h` (7 días) |
| `grafana/provisioning/datasources/datasources.yml` | Provisioning Grafana | Registra automáticamente `Prometheus` (default), `Tempo` y `Loki` con correlación cruzada por `trace_id` |
| `grafana/provisioning/dashboards/dashboards.yml` | Provisioning Grafana | Apunta Grafana a `/var/lib/grafana/dashboards` dentro de la carpeta **KAKAO NEXUS** |
| `grafana/dashboards/kakao-nexus-overview.json` | Dashboard Grafana | Tablero **KAKAO NEXUS — Salud & OpenTelemetry** (`uid: kakao-nexus-overview`, `version: 4`, 18 paneles: queries `otelcol_*` sin `_total`, HTTP RPS/p95 y pipeline IoT `kakao_nexus_iot_*`) |
| `scripts/backup.sh` | Script Bash | Respaldo binario `pg_dump -Fc` hacia `./backups/` (sin flag `-t` para no corromper el binario) |
| `scripts/restore-test.sh` | Script Bash | Restaura un `.dump` en base temporal, valida esquemas (`public`, `iot`, `analytics`) y compara conteos de 5 tablas clave (`sales_orders`, `batches`, `telemetry_climate`, `demand_forecast_14d`, `diagnostic_correlations`) antes de borrarla |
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
| PostgreSQL 18 + TimescaleDB | `localhost:5432` | `postgresql://${POSTGRES_USER}:${POSTGRES_PASSWORD}@localhost:5432/kakao_nexus` *(desde `.env`)* |
| Redis 7 | `localhost:6379` | `redis://:${REDIS_PASSWORD}@localhost:6379` *(desde `.env`)* |
| RabbitMQ AMQP | `localhost:5672` | `amqp://${RABBITMQ_USER}:${RABBITMQ_PASSWORD}@localhost:5672` *(desde `.env`)* |
| RabbitMQ Management UI | `http://localhost:15672` | Inspección de exchanges, colas y DLQ (`RABBITMQ_USER` / `RABBITMQ_PASSWORD` en `.env`) |
| OTel Collector (gRPC / HTTP) | `localhost:4317` / `localhost:4318` | Ingesta OTLP (en red interna usar `http://otel-collector:4318`) |
| OTel Collector (Métricas app) | `http://localhost:8889/metrics` | Métricas de aplicaciones convertidas con namespace `kakao_nexus` |
| OTel Collector (Health) | `http://localhost:13133` | `200 {"status":"Server available"}` |
| Tempo | `http://localhost:3200/ready` | `200 ready` — API de consulta de trazas |
| Loki | `http://localhost:3100/ready` | `200 ready` — API de consulta e ingesta OTLP (`/otlp`) |
| Prometheus | `http://localhost:9090/-/ready` | `200 Prometheus Server is Ready.` — UI y API de métricas |
| Grafana | `http://localhost:3002` | `GRAFANA_ADMIN_USER` / `GRAFANA_ADMIN_PASSWORD` (en `.env`) — Datasources `prometheus`, `tempo`, `loki` + tablero `kakao-nexus-overview` (`v3`) |
| Metabase OSS | `http://localhost:3001` | `GET /api/health` → `200 {"status":"ok"}` — UI de BI |

> Puertos respetados y libres para otros equipos: `3000` (Web Next.js), `4000` (Backend NestJS), `8001` (`ai-assistant-svc`), `8081` (Expo), `1883`/`8883` (EMQX Auto 1).

### 3.2 Artefactos de Operación
- **Respaldo:** `./backups/kakao_nexus_YYYYMMDD_HHMMSS.dump` (generado por `scripts/backup.sh`, ignorado por `.gitignore`).
- **Correlación automática en Grafana:**
  - `Loki → Tempo`: `derivedFields` extrae `trace_id` / `traceId` (16–32 hex o UUID 36 chars) desde los logs y enlaza a la traza en Tempo.
  - `Tempo → Loki` y `Tempo → Prometheus`: `tracesToLogsV2` y `tracesToMetrics` configurados automáticamente.
- **Tablero en Grafana (`uid: kakao-nexus-overview`, `version: 4`):** 18 paneles verificados en vivo (`2026-12-30`): estado de targets (`up`), métricas internas `otelcol_*` sin `_total`, tasa de ingesta OTLP de aplicaciones, series `kakao_nexus_*` por `service_name`, **HTTP requests/s y latencia p95 (ms)** y **5 métricas del pipeline IoT (`kakao_nexus_iot_*`)**.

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
3. **Pipeline OpenTelemetry (alineado con `REQ-QA-10`, Core `11ad161` en `main` `90accd0` y protocolo `retest-ops-42d6b92.md`):**
   - Todos los datos pasan por `memory_limiter` (`256 MiB`, spike `64 MiB`) y `batch` (`timeout: 2s`, `send_batch_size: 512`) antes de exportarse.
   - **Estrategia de métricas sin duplicidad:** `team-core/backend/src/instrumentation.ts` (en `11ad161`) envía **trazas (`/v1/traces`), métricas de baja cardinalidad (`/v1/metrics` cada `15 s`: `http_server_requests_total` y `http_server_request_duration_ms`, sin `trace_id` en labels) y logs sanitizados (`/v1/logs` en `res.on('finish')` para `201`/`403` + `emitOtelAuditLog`)** vía OTLP HTTP hacia `http://otel-collector:4318`. Por ello, `prometheus.yml` **no** realiza scrape directo `/metrics` contra `backend:4000`, evitando series duplicadas con `otel-collector:8889`.
   - **Corrección `otelcol_*` en `0.114.0` (detectada por QA en `retest-grafana-c6f2361.json`):** en `otelcol-contrib:0.114.0`, las métricas internas del colector no incluyen el sufijo `_total` (`otelcol_receiver_accepted_spans`, `otelcol_receiver_accepted_log_records`, `otelcol_exporter_sent_spans`, `otelcol_receiver_accepted_metric_points`, `otelcol_receiver_refused_*`). Se corrigieron los 7 paneles afectados en `v4` y se retiró `or vector(0)` de los contadores de *ingesta* para distinguir ausencia real de datos vs cero medido.
   - **Observabilidad IoT (Auto 1 / PR #8):** `team-automation/iot-ingestion-svc/src/instrumentation.ts` emite `iot_messages_ingested_total`, `iot_duplicate_total`, `iot_dead_letter_total`, `iot_rules_triggered_total` e `iot_late_messages_total` por OTLP HTTP hacia `:4318`; `v4` incluye 5 paneles específicos con prefijo `kakao_nexus_`.
   - **Ajuste aplicado en `0.114.0`:** por defecto `otelcol-contrib` enlazaba sus métricas internas (`:8888`) solo a `localhost`, impidiendo el scrape desde Prometheus. Se fijó `service.telemetry.metrics.address: "0.0.0.0:8888"`, dejando `5/5` targets en `up`.
4. **Integración sin duplicados con Core (`REQ-QA-09`), limpieza GitGuardian y regla PostgreSQL 18:**
   - Core publicó `team-core/backend/docker-compose.ops-integration.yml` (actualizado en `11ad161` a `node:24-alpine` con healthcheck `fetch` nativo), que se une a la red externa `kakao-nexus-net` sin duplicar PostgreSQL, Redis, RabbitMQ ni volúmenes.
   - **Cero contraseñas embebidas (GitGuardian):** `team-automation/ops/docker-compose.yml` exige explícitamente `POSTGRES_PASSWORD`, `REDIS_PASSWORD`, `RABBITMQ_PASSWORD` y `GRAFANA_ADMIN_PASSWORD` desde `--env-file team-automation/ops/.env` (ver `.env.example`), igual que los Compose de Core (`11ad161`).
   - Nuestro volumen de `timescale/timescaledb:latest-pg18` se monta en `/var/lib/postgresql` (cumpliendo el requisito de PostgreSQL 18 confirmado por Core).
5. **Respaldo y Restauración (`backup.sh` / `restore-test.sh`):**
   - `backup.sh` ejecuta `docker exec` **sin** `-t` (pseudo-TTY) para evitar que se corrompa el stream binario de `pg_dump -Fc`.
   - `restore-test.sh` crea una base temporal (`kakao_restore_check_<epoch>`), restaura con `pg_restore`, comprueba que existan los esquemas `public`, `iot` y `analytics`, y compara conteos de `public.sales_orders`, `public.batches`, `iot.telemetry_climate`, `analytics.demand_forecast_14d` y `analytics.diagnostic_correlations` solo si ya fueron creadas (no falla antes de las migraciones). Al salir ejecuta `DROP DATABASE` mediante `trap cleanup EXIT`.
   - Ambos scripts usan saltos de línea `LF` para ejecutarse sin problemas en Linux, WSL o Git Bash.
   - **Nota de QA (`QA-10`, 29 Dic 2026):** en la prueba local de restauración de Equipo 3 (`32` tablas, `129` filas), `pg_dump` emitió una advertencia **no bloqueante** por restricciones circulares en `continuous_agg` de TimescaleDB; el dump completo y `pg_restore --exit-on-error` terminaron correctamente. Conservar esta observación para el retest integrado.

### 4.3 Evidencia de Verificación en Vivo (30 Dic 2026)

- **Validación estática:** `JSON OK` (`version=4`, `panels=18`, `bad_otelcol_total=[]`), `YAML OK: 7 files`, `docker compose --env-file team-automation/ops/.env.example ... config --quiet` → `COMPOSE CONFIG OK`, `docker-compose.prod.yml` → `COMPOSE PROD OK`, `caddy/Caddyfile` (`caddy:2-alpine caddy validate`) → **`Valid configuration`** *(si VS Code marca `{` en la línea 7 con `source: PowerShell`, es un falso positivo porque asignó el archivo sin extensión a PowerShell; cambiar modo de lenguaje a **Plain Text** o Caddyfile)*.
- **Escaneo de seguridad Trivy (`OPS-04` — 4 capas, `HIGH,CRITICAL`, caché `kakao_trivy_cache`):**
  - `kakao-nexus-ai-assistant:latest` (Auto 2 IA, `alpine 3.25.1`): **`0` HIGH / `0` CRITICAL** *(migrado desde `python:3.12-slim` `debian 13.8`: `54` → `0`)*.
  - `iot-ingestion-svc-iot-ingestion-svc` (Auto 1 IoT, `alpine 3.25.1`): **`0` HIGH / `0` CRITICAL**.
  - `backend-backend:latest` (Core, `alpine 3.25.1`): **`0` HIGH / `0` CRITICAL** *(re-escaneado en Cloud el 31 Dic 2026 tras PR #18 `7ca2c50` / `BE-04` `apk upgrade --no-cache`; bajó de `3 HIGH` → **`0`**)*.
  - `emqx/emqx:5.8.4` (Auto 1 Broker, `debian 12.8`): **`66` HIGH / `8` CRITICAL** en imagen base upstream *(p. ej. `openssl`, `zlib`)* + 2 claves demo upstream en `/opt/emqx/etc/certs/{client-key,key}.pem` *(se reemplazan en Cloud con TLS real `8883`; sugerir a Auto 1 evaluar bump de tag `emqx:5.x`)*.
- **Stack integrado de 4 capas levantado (`13/13` contenedores en `kakao-nexus-net`):**
  - `ops` (9): `kakao-postgres` *(host `:5433` → `:5432` en PC con PostgreSQL nativo en `5432`)*, `kakao-redis`, `kakao-rabbitmq`, `kakao-otel-collector`, `kakao-tempo`, `kakao-loki`, `kakao-prometheus`, `kakao-grafana` (`:3002`), `kakao-metabase` (`:3001`).
  - Core (1): `kakao-backend` (`:4000`, `healthy`).
  - Auto 2 IA (1): `kakao-ai-assistant` (`:8001`, imagen `python:3.12-alpine`, `ready`, `redis: up`).
  - Auto 1 IoT (2): `kakao-emqx` (`emqx:5.8.4`, puertos `1883`/`8883`/`18083`, certificados MQTTS locales) y `kakao-iot-ingestion` (`:4010`, reglas `R-CLIM-01..R-OPS-04` activas, 4 hypertables `iot.*` creadas).
- **Prometheus targets:** `5/5` en `up` (`loki`, `tempo`, `prometheus`, `otel-collector-apps`, `otel-collector-internal`).
- **Queries PromQL `v4` en vivo:** `8/8` base con `series=1` (`sum(up)`, `otelcol_receiver_accepted_spans`, `otelcol_receiver_accepted_log_records`, `otelcol_exporter_sent_spans`, `otelcol_receiver_accepted_metric_points`, `count({__name__=~"kakao_nexus_.*"})`, `kakao_nexus_http_server_requests_total` y latencia **p95 HTTP**).
- **Ráfaga MQTT 5.0 en vivo (`env-01` y `door-01`) → TimescaleDB + 5/5 paneles IoT en Grafana `v4`:**
  - Persistencia `iot.*`: `iot.telemetry_climate: 2`, `iot.telemetry_door_stock: 1`, `iot.iot_dead_letter: 1`.
  - Prometheus / Grafana `v4`: `sum(kakao_nexus_iot_messages_ingested_total)` = **`3`**, `sum(kakao_nexus_iot_duplicate_total)` = **`1`**, `sum(kakao_nexus_iot_dead_letter_total)` = **`1`**, `sum(kakao_nexus_iot_late_messages_total)` = **`1`**, `sum(kakao_nexus_iot_rules_triggered_total)` = **`1`**.
- **Backup & Restore integrado (`REQ-QA-14` / `QA-10`):**
  - `backup.sh`: generó `./backups/kakao_nexus_20261230_223242.dump` (`180592` bytes, ignorado en Git). Emitió la advertencia esperada **no bloqueante** de TimescaleDB: `circular foreign-key constraints on this table: continuous_agg`.
  - `restore-test.sh`: restauró limpiamente, verificó `3/3` esquemas (`analytics`, `iot`, `public`), igualó los `5/5` conteos (`public.sales_orders: 0=0`, `public.batches: 4=4`, `iot.telemetry_climate: 2=2`, `analytics.demand_forecast_14d: 24=24`, `analytics.diagnostic_correlations: 3=3`) y eliminó la base temporal.
- **Grafana provisioning:** datasources `Loki`, `Prometheus` (default), `Tempo` y dashboard `kakao-nexus-overview` (`18` paneles) cargados automáticamente.

### 4.4 Despliegue Cloud HTTPS + MQTTS Verificado (`OPS-01`, 31 Dic 2026)

- **Infraestructura:** Oracle Cloud Free Tier (créditos Free Trial, sin upgrade a PAYG), región **`us-ashburn-1`**, VM **`VM.Standard.E5.Flex`** (`x86_64`, `2` OCPUs, `16 GB RAM`, `Ubuntu 24.04 LTS`, `100 GB` disco, `2 GiB` swap), VCN `kakao-nexus-vcn` con subnet pública. *(Sin publicar IP pública, OCIDs ni rutas de llaves en el repositorio.)*
- **Dominio y secretos:** subdominio DuckDNS **`kakao-nexus.duckdns.org`**; los `6` archivos `.env` se generaron directamente en la VM con claves aleatorias (`openssl rand -hex`, `chmod 600`), cero credenciales en Git.
- **Stack en vivo (`15/15` contenedores en `kakao-nexus-net`):**
  - `healthy`: `kakao-postgres`, `kakao-redis`, `kakao-rabbitmq`, `kakao-prometheus`, `kakao-grafana`, `kakao-metabase`, `kakao-backend`, `kakao-ai-assistant`, `kakao-iot-ingestion` y `kakao-web` (`Next.js` compilado con `NEXT_PUBLIC_API_URL=https://kakao-nexus.duckdns.org/api/v1`, `NEXT_PUBLIC_WS_URL=https://kakao-nexus.duckdns.org`, `NEXT_PUBLIC_METABASE_URL=https://kakao-nexus.duckdns.org/bi`).
  - `Up`: `kakao-caddy`, `kakao-otel-collector`, `kakao-tempo`, `kakao-loki` y `kakao-emqx` *(sirviendo TLS real en `8883`; nota para Auto 1: `docker-compose.emqx.yml` tiene `$resp` sin escapar `$$resp` en su healthcheck, por lo que Docker muestra `starting` aunque EMQX opera normal)*.
- **Verificación pública HTTPS y MQTTS (`TLS=0` — Let's Encrypt):**
  - `GET http://kakao-nexus.duckdns.org/` → **`HTTP 308`** → `https://kakao-nexus.duckdns.org/`
  - `GET https://kakao-nexus.duckdns.org/` → **`HTTP 200`**, `TLS=0`
  - `GET https://kakao-nexus.duckdns.org/api/v1/health/ready` → **`HTTP 200`**, `postgres: up`, `redis: up`, `rabbitmq: up`, `TLS=0`
  - `GET https://kakao-nexus.duckdns.org/bi/api/health` → **`HTTP 200`**, `{"status":"ok"}`, `TLS=0`
  - `openssl s_client` → `kakao-nexus.duckdns.org:8883` (`CN=kakao-nexus.duckdns.org`, `issuer=Let's Encrypt YE2`, **`Verify return code: 0 (ok)`**)
- **Superficie de red verificada externamente (OCI Security List + `iptables` persistido):**
  - **Abiertos:** **`80/TCP`**, **`443/TCP`**, **`443/UDP`**, **`8883/TCP`** *(más `22/TCP` SSH)*.
  - **Cerrados / filtrados externamente:** **`5432`**, **`6379`**, **`5672`**, **`3002`**, **`9090`**, **`1883`**, **`18083`**.
