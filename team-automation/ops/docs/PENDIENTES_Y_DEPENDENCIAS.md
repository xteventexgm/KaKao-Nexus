# Pendientes y Dependencias — `team-automation/ops/`

> **Ámbito:** únicamente tareas y dependencias propias del flujo de **`team-automation/ops/`** (Docker, red `kakao-nexus-net`, OpenTelemetry, Grafana Stack, backups/restore, seguridad de despliegue y HTTPS).  
> **Última revisión:** 30 de diciembre de 2026 (`origin/main` `fe34eba`; PR #1–#4 y #6–#13 mergeados en `main`).

---

## Bloque de tareas completadas

| Requisito previo / Tarea de Ops | Responsable | Estado | Día ejecutado | Evidencia / Ubicación |
|---|---|---|---|---|
| **Estructura base `team-automation/ops/`** | Auto 2 (`ops/`) | ✅ Completado | 28 Dic 2026 | `main` (`4ae03b1`, PR #1) |
| **Docker base + red `kakao-nexus-net` + bootstrap `init-schemas.sql`** | Auto 2 (`ops/`) | ✅ Completado | 28–30 Dic 2026 | `main` (PR #1, #4, #7 y #11; `timescaledb`, `pgcrypto`, esquemas `iot` y `analytics`) |
| **Limpieza de secretos `${VAR}` (GitGuardian)** | Auto 2 (`ops/`) | ✅ Completado | 29–30 Dic 2026 | PR #11 (`97b252b`) y PR #12 (`5e2556e`); `GitGuardian`, `Gitleaks` y `Verify Monorepo Structure` en verde |
| **Stack OpenTelemetry + Tempo + Loki + Prometheus + Grafana `v4`** | Auto 2 (`ops/`) | ✅ Completado | 28–30 Dic 2026 | `kakao-nexus-overview.json` `v4` (`18` paneles); `5/5` targets `up` y `8/8` queries PromQL con datos reales (`2026-12-30`) |
| **Integración `ops/` + `backend` + `ai-assistant-svc` (`kakao-nexus-net`)** | Auto 2 (`ops/`) | ✅ Completado | 30 Dic 2026 | `11/11` contenedores activos (`8` `healthy` + `otel`/`tempo`/`loki`); sin duplicar Postgres/Redis/RabbitMQ |

---

## Bloque Día 3–4 (30–31 Dic)

> *Tareas faltantes y dependencias exclusivas de `ops/`.* *(Al cierre de este bloque se moverán a `Bloque de tareas completadas`.)*

### 1. Tareas faltantes propias de `ops/`

| Tarea `ops/` | Prioridad | Estado | Criterio de cierre |
|---|---|---|---|
| **Integrar capa Auto 1 (`emqx` + `iot-ingestion-svc`) al stack vivo (`REQ-QA-09`)** | Alta | ⏳ Por ejecutar | Levantar los Compose de `emqx` e `iot-ingestion-svc` sobre `kakao-nexus-net` y comprobar datos en los 5 paneles `kakao_nexus_iot_*` de Grafana `v4` |
| **Backup y restore integrado (`REQ-QA-14` / `QA-10`)** | Alta | ⏳ Por ejecutar | Correr `scripts/backup.sh` y `scripts/restore-test.sh` sobre el stack integrado (`public` + `iot` + `analytics`), documentando la advertencia no bloqueante `continuous_agg` de TimescaleDB |
| **Despliegue Cloud HTTPS (`docker-compose.prod.yml`)** | Media | ⏳ Por hacer | Configurar `docker-compose.prod.yml` + proxy inverso Caddy/Nginx con TLS automático (`443` / `8883` MQTTS) y escaneo Trivy de imágenes |

### 2. Dependencias de otros equipos requeridas por `ops/`

- **Líder del Proyecto:** definir política de **`origin/develop`** (PR #1–#4 y #6–#13 entraron a `main`; `develop` sigue en `83f2b6f`) y confirmar servidor/dominio Cloud para el despliegue HTTPS.
- **Equipo 1 — Core (`team-core/backend` + `web`):** `docker-compose.ops-integration.yml` y OTLP HTTP ya verificados en vivo (`kakao-backend` `healthy`); avisar si cambia algún puerto o variable `.env`.
- **Equipo 2 — Auto 1 (`emqx/` + `iot-ingestion-svc/`):** confirmar certificados TLS/MQTTS (`8883`) para `docker-compose.prod.yml` y coordinar arranque de `emqx` + `iot-ingestion-svc` en `kakao-nexus-net`.
- **Equipo 3 — Docs/QA:** registrar evidencia formal de re-verificación sobre Grafana `v4` (`18` paneles, `8/8` queries `series=1`) y coordinar `QA-10` backup/restore sobre el stack integrado.
