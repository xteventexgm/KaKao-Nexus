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
| `grafana` | `observability` | `3002` | Dashboards unificados (`admin` / `dev_only_grafana_pass` en dev) |
| `metabase` | `bi` | `3001` | BI gerencial conectado al esquema `analytics.*` |

> Reservados por otros módulos: `3000` (Web Next.js), `4000` (Backend NestJS), `8001` (`ai-assistant-svc`), `8081` (Expo), `1883`/`8883` (EMQX Auto 1).

## Inicio Rápido

1. Opcional: copia `.env.example` como `.env` dentro de `team-automation/ops/` (nunca lo subas a Git).
2. Levanta los perfiles que necesites desde la raíz del monorepo:

```powershell
# Solo infraestructura base (PostgreSQL + TimescaleDB, Redis, RabbitMQ)
docker compose -f team-automation/ops/docker-compose.yml up -d

# Base + Observabilidad (OTel Collector, Tempo, Loki, Prometheus, Grafana)
docker compose -f team-automation/ops/docker-compose.yml --profile observability up -d

# Todo (Base + Observabilidad + Metabase BI)
docker compose -f team-automation/ops/docker-compose.yml --profile observability --profile bi up -d

# Ver estado y healthchecks
docker compose -f team-automation/ops/docker-compose.yml --profile observability --profile bi ps
```

## Conectar `team-core/backend` a OpenTelemetry

El backend en NestJS ya incluye `src/instrumentation.ts` y envía trazas a `${OTEL_EXPORTER_OTLP_ENDPOINT}/v1/traces`. En su `.env` local configura:

```env
OTEL_SERVICE_NAME=kakao-nexus-backend
OTEL_EXPORTER_OTLP_ENDPOINT=http://localhost:4318
```

*(Dentro de la red Docker `kakao-nexus-net` se usa `http://otel-collector:4318`.)*

En Grafana (`http://localhost:3002`), los datasources **Prometheus**, **Tempo** y **Loki** ya se aprovisionan automáticamente con correlación `trace_id` ↔ logs/trazas, junto con el tablero inicial **KAKAO NEXUS — Salud & OpenTelemetry**.

## Backups y Prueba de Restauración

```bash
# Generar respaldo (.dump queda ignorado por .gitignore)
./team-automation/ops/scripts/backup.sh ./backups

# Probar restauracion en base temporal y validar esquemas/filas
./team-automation/ops/scripts/restore-test.sh ./backups/kakao_nexus_YYYYMMDD_HHMMSS.dump
```

## Documentación Detallada
- [OPS_GUIDE.md](./docs/OPS_GUIDE.md) — Qué tiene, qué recibe, qué da y cómo funciona por dentro (con evidencia de verificación en vivo).
- [PENDIENTES_Y_DEPENDENCIAS.md](./docs/PENDIENTES_Y_DEPENDENCIAS.md) — Constancia del bloque Día 1–2 y pendientes/dependencias para el bloque Día 3–4.

## Integración Pendiente (sin bloquear el arranque actual)
- **Auto 1:** añadir servicios `emqx` e `iot-ingestion-svc` en la red `kakao-nexus-net` y activar su target en `prometheus/prometheus.yml`.
- **Auto 2 (siguiente paso):** conectar `ai-assistant-svc` (`:8001`) y el ETL hacia `analytics.*` para alimentar Metabase.
- **Producción Cloud:** crear `docker-compose.prod.yml` + proxy inverso HTTPS (Caddy/Nginx) al consolidar los servicios.
