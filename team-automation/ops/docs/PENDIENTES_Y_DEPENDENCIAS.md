# Pendientes y Dependencias — `team-automation/ops/`

> **Ámbito:** únicamente tareas y dependencias propias del flujo de **`team-automation/ops/`** (Docker, red `kakao-nexus-net`, OpenTelemetry, Grafana Stack, backups/restore, seguridad de despliegue y HTTPS).  
> **Última revisión:** 30 de diciembre de 2026 (`origin/main` `231b2b3`; PR #1–#4 y #6–#11 ya mergeados en `main`).

---

## Bloque Día 1–2 (28–29 Dic)

> *Constancia de base requerida para `ops/`.*

| Entregable `ops/` | Responsable | Estado Actual (30 Dic) | Evidencia / Ubicación | Pendiente |
|---|---|---|---|---|
| **Estructura base `team-automation/ops/`** | Auto 2 (`ops/`) | ✅ Completado | `main` (`4ae03b1`, PR #1) | Nada |
| **Docker base + red `kakao-nexus-net` + bootstrap `init-schemas.sql`** | Auto 2 (`ops/`) | ✅ Completado | `main` (PR #1, #4, #7 y #11; `timescaledb`, `pgcrypto`, esquemas `iot` y `analytics`) | Nada |
| **Limpieza de secretos `${VAR}` (GitGuardian)** | Auto 2 (`ops/`) | ✅ Completado en `main` | PR #11 mergeado (`97b252b`): `GitGuardian`, `Gitleaks` y `Verify Monorepo Structure` en verde | Nada |
| **Stack OpenTelemetry + Tempo + Loki + Prometheus + Grafana** | Auto 2 (`ops/`) | ✅ Completado en `main` | PR #11 mergeado (`97b252b`): `kakao-nexus-overview.json` `v4` (`18` paneles, queries `otelcol_*` corregidas + 5 paneles IoT) | Re-verificar paneles `v4` en vivo |
| **Definición de rama base (`main` vs `develop`)** | Líder | ⏳ Pendiente | PR #1–#4 y #6–#11 integrados en `main`; `origin/develop` sigue en `83f2b6f` | Confirmar si se sincroniza o retira `origin/develop` |

---

## Bloque Día 3–4 (30–31 Dic)

> *Tareas faltantes y dependencias exclusivas de `ops/`.*

### 1. Tareas faltantes propias de `ops/`

| Tarea `ops/` | Prioridad | Estado | Criterio de cierre |
|---|---|---|---|
| **Arranque integrado de 4 capas (`REQ-QA-09`)** | Alta | ⏳ Por ejecutar | Levantar `ops` + `backend` + `emqx` + `iot-ingestion-svc` en `kakao-nexus-net` sin duplicar Postgres/Redis/RabbitMQ ni volúmenes |
| **Re-verificación en vivo Grafana `v4` (`REQ-QA-10`)** | Alta | ⏳ Por ejecutar | Confirmar datos reales en los `18` paneles (`otelcol_receiver_accepted_spans`, `log_records`, `metric_points`, `exporter_sent_spans`, `http_server_*` y `kakao_nexus_iot_*`) y correlación `trace_id` en Tempo/Loki |
| **Backup y restore integrado (`REQ-QA-14` / `QA-10`)** | Alta | ⏳ Por ejecutar | Correr `scripts/backup.sh` y `scripts/restore-test.sh` sobre el stack integrado (`public` + `iot` + `analytics` cuando esté cargado) documentando la advertencia no bloqueante `continuous_agg` de TimescaleDB |
| **Despliegue Cloud HTTPS (`docker-compose.prod.yml`)** | Media | ⏳ Por hacer | Configurar `docker-compose.prod.yml` + proxy inverso Caddy/Nginx con TLS automático (`443` / `8883` MQTTS) y escaneo Trivy de imágenes |

### 2. Dependencias de otros equipos requeridas por `ops/`

- **Líder del Proyecto:** definir política de **`origin/develop`** y confirmar servidor/dominio Cloud para el despliegue HTTPS.
- **Equipo 1 — Core (`team-core/backend` + `web`):** mantener `docker-compose.ops-integration.yml` y emisión OTLP HTTP hacia `http://otel-collector:4318` (en `main` sin doble scrape `/metrics`); `web` ya actualizó su `Dockerfile` a `node:24-alpine` (`245158b`); avisar si cambia algún puerto o variable `.env`.
- **Equipo 2 — Auto 1 (`emqx/` + `iot-ingestion-svc/`):** mantener sus Compose integrados sobre `kakao-nexus-net` y emisión OTLP `iot_*` hacia `http://otel-collector:4318` (PR #8/#9 en `main`); confirmar certificados TLS/MQTTS (`8883`) para `docker-compose.prod.yml`.
- **Equipo 3 — Docs/QA:** re-ejecutar la validación de **`retest-grafana-c6f2361.json`** sobre `v4` (ya en `main` `97b252b`) y adjuntar evidencia de **`REQ-QA-09/10`** y **`QA-10`** integrado.
