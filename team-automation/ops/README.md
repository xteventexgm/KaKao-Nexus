# `team-automation/ops/` — Infraestructura Base, Observabilidad (OTel) & SRE

Módulo de **Equipo 2 / Auto 2** con el stack Docker modular, OpenTelemetry Collector + Grafana Stack y scripts de respaldo/restauración. Vive aislado dentro de `team-automation/ops/` para no generar conflictos con otros sub-equipos.

## Arquitectura y Puertos (Sin Colisiones)

| Servicio | Perfil | Puerto Host | Propósito |
|---|---|---|---|
| `postgres-timescale` | *(base)* | `5432` | PostgreSQL 18 + TimescaleDB (`public`, `iot`, `analytics`) |
| `redis` | *(base)* | `6379` | Caché KPI, idempotencia y dedup IoT |
| `rabbitmq` | *(base)* | `5672` / `15672` | Broker AMQP + UI de administración |
| `otel-collector` | `observability` | `4317` / `4318` / `8889` / `13133` | Recibe OTLP gRPC (`4317`) y HTTP (`4318`), expone métricas (`8889`) y health (`13133`) |
| `tempo` | `observability` | `3200` | Almacenamiento y consulta de trazas distribuidas |
| `loki` | `observability` | `3100` | Ingesta OTLP y consulta de logs |
| `prometheus` | `observability` | `9090` | Métricas de OTel Collector y servicios |
| `grafana` | `observability` | `3002` | Dashboards unificados (`GRAFANA_ADMIN_USER` / `GRAFANA_ADMIN_PASSWORD` desde `.env`) |
| `metabase` | `bi` | `3001` | BI gerencial conectado al esquema `analytics.*` |

> Reservados por otros módulos: `3000` (Web Next.js), `4000` (Backend NestJS), `8001` (`ai-assistant-svc`), `8081` (Expo), `1883`/`8883` (EMQX Auto 1).

## Inicio Rápido

1. Copia `.env.example` como `.env` dentro de `team-automation/ops/` y reemplaza los `CHANGE_ME_*` (obligatorio desde la limpieza GitGuardian alineada con Core `11ad161`; **nunca** subas `.env` a Git).
2. Levanta los perfiles que necesites desde la raíz del monorepo:

```powershell
# Solo infraestructura base (PostgreSQL + TimescaleDB, Redis, RabbitMQ)
docker compose --env-file team-automation/ops/.env -f team-automation/ops/docker-compose.yml up -d

# Base + Observabilidad (OTel Collector, Tempo, Loki, Prometheus, Grafana)
docker compose --env-file team-automation/ops/.env -f team-automation/ops/docker-compose.yml --profile observability up -d

# Todo (Base + Observabilidad + Metabase BI)
docker compose --env-file team-automation/ops/.env -f team-automation/ops/docker-compose.yml --profile observability --profile bi up -d

# Ver estado y healthchecks
docker compose --env-file team-automation/ops/.env -f team-automation/ops/docker-compose.yml --profile observability --profile bi ps
```

## Conectar `team-core/backend` (Arranque Integrado `REQ-QA-09` + OTel `REQ-QA-10`)

El backend NestJS (desde `origin/feat/core-frontend-proposals` `11ad161`, imagen `node:24-alpine` con healthcheck `fetch`) incluye `team-core/backend/docker-compose.ops-integration.yml` para unirse a `kakao-nexus-net` **sin duplicar** PostgreSQL, Redis, RabbitMQ ni volúmenes:

```powershell
# 1. Levantar stack base + observabilidad de Ops (crea red kakao-nexus-net)
docker compose --env-file team-automation/ops/.env -f team-automation/ops/docker-compose.yml --profile observability up -d

# 2. Unir el Backend (con las mismas credenciales DB/Redis/RabbitMQ en team-core/backend/.env)
docker compose --env-file team-core/backend/.env -f team-core/backend/docker-compose.ops-integration.yml up -d --build
```

Su `src/instrumentation.ts` envía **trazas (`/v1/traces`), métricas (`/v1/metrics` cada `15 s`, incluyendo `http_server_requests_total` y `http_server_request_duration_ms` de baja cardinalidad) y logs sanitizados (`/v1/logs` en `201`/`403`)** vía OTLP HTTP hacia `${OTEL_EXPORTER_OTLP_ENDPOINT}`:

```env
OTEL_SERVICE_NAME=kakao-nexus-backend
# En host local:
OTEL_EXPORTER_OTLP_ENDPOINT=http://localhost:4318
# Dentro de la red Docker kakao-nexus-net:
# OTEL_EXPORTER_OTLP_ENDPOINT=http://otel-collector:4318
```

> **Sin doble scrape:** no se habilita scrape directo `/metrics` en `prometheus.yml` para el backend, evitando series duplicadas con el exportador `otel-collector:8889`.

En Grafana (`http://localhost:3002`), los datasources **Prometheus**, **Tempo** y **Loki** se aprovisionan automáticamente con correlación `trace_id` ↔ logs/trazas, junto con el tablero **KAKAO NEXUS — Salud & OpenTelemetry** (`version: 3`, 13 paneles: salud OTel, series `kakao_nexus_*`, requests/s y latencia p95 HTTP).

## Documentación Detallada
- [OPS_GUIDE.md](./docs/OPS_GUIDE.md) — Qué tiene, qué recibe, qué da y cómo funciona por dentro (con evidencia de verificación en vivo).
- [PENDIENTES_Y_DEPENDENCIAS.md](./docs/PENDIENTES_Y_DEPENDENCIAS.md) — Constancia del bloque Día 1–2 y pendientes/dependencias para el bloque Día 3–4 (actualizado al 29 Dic 2026).

## Backups y Prueba de Restauración

```bash
# Generar respaldo (.dump queda ignorado por .gitignore)
./team-automation/ops/scripts/backup.sh ./backups

# Probar restauracion en base temporal y validar esquemas/filas
./team-automation/ops/scripts/restore-test.sh ./backups/kakao_nexus_YYYYMMDD_HHMMSS.dump
```

## Integración Pendiente (sin bloquear el arranque actual)
- **Auto 1:** añadir servicios `emqx` e `iot-ingestion-svc` en la red `kakao-nexus-net` (exportando por OTLP `:4318` o activando target opcional en `prometheus/prometheus.yml`).
- **Auto 2 (siguiente paso):** conectar `ai-assistant-svc` (`:8001`, contrato `{ answer, sources, data }` `< 4 s`) y el ETL hacia `analytics.*` para alimentar Metabase (`:3001`) y definir `NEXT_PUBLIC_METABASE_EMBED_URL` para Web.
- **Producción Cloud:** crear `docker-compose.prod.yml` + proxy inverso HTTPS (Caddy/Nginx) y escaneo de imágenes (Trivy) al consolidar los servicios.
