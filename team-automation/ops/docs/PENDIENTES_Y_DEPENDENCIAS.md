# Pendientes y Dependencias — `team-automation/ops/`

> **Ámbito:** únicamente tareas y dependencias propias del flujo de **`team-automation/ops/`** (Docker, red `kakao-nexus-net`, OpenTelemetry, Grafana Stack, backups/restore, seguridad de despliegue y HTTPS).  
> **Última revisión:** 30 de diciembre de 2026 (`origin/main` `e005395`; stack de 4 capas `13/13`, `5/5` paneles IoT en Grafana `v4`, backup/restore 3 esquemas y `Caddyfile` + Trivy verificados).

---

## Bloque de tareas completadas

| Requisito previo / Tarea de Ops | Responsable | Estado | Día ejecutado | Evidencia / Ubicación |
|---|---|---|---|---|
| **Estructura base `team-automation/ops/`** | Auto 2 (`ops/`) | ✅ Completado | 28 Dic 2026 | `main` (`4ae03b1`, PR #1) |
| **Docker base + red `kakao-nexus-net` + bootstrap `init-schemas.sql`** | Auto 2 (`ops/`) | ✅ Completado | 28–30 Dic 2026 | `main` (PR #1, #4, #7 y #11; `timescaledb`, `pgcrypto`, esquemas `iot` y `analytics`) |
| **Limpieza de secretos `${VAR}` (GitGuardian)** | Auto 2 (`ops/`) | ✅ Completado | 29–30 Dic 2026 | PR #11 (`97b252b`), PR #12 (`5e2556e`), PR #14 (`ed2bfb7`); `GitGuardian`/`Gitleaks` en verde |
| **Stack OpenTelemetry + Tempo + Loki + Prometheus + Grafana `v4`** | Auto 2 (`ops/`) | ✅ Completado | 28–30 Dic 2026 | `kakao-nexus-overview.json` `v4` (`18` paneles); `5/5` targets `up` y `8/8` queries PromQL con datos reales (`2026-12-30`) |
| **Integración `ops/` + `backend` + `ai-assistant-svc` (`kakao-nexus-net`)** | Auto 2 (`ops/`) | ✅ Completado | 30 Dic 2026 | `11/11` base activos (`kakao-backend` `healthy`, `kakao-ai-assistant` `ready`, sin duplicar Postgres/Redis/RabbitMQ) |
| **Integrar capa Auto 1 (`emqx` + `iot-ingestion-svc`) al stack vivo (`REQ-QA-09`)** | Auto 2 (`ops/`) + Auto 1 | ✅ Completado (local) | 30 Dic 2026 | `13/13` contenedores en `kakao-nexus-net` (`emqx:5.8.4` + `kakao-iot-ingestion`, `4` hypertables `iot.*`, reglas `R-CLIM-01..R-OPS-04`); ráfaga MQTT 5.0 verificó **`5/5` paneles IoT** en Grafana `v4` (`ingested=3`, `duplicate=1`, `dead_letter=1`, `late=1`, `rules_triggered=1`) |
| **Backup y restore integrado (`REQ-QA-14` / `QA-10`)** | Auto 2 (`ops/`) | ✅ Completado (local) | 30 Dic 2026 | `backup.sh` generó `./backups/kakao_nexus_20261230_223242.dump` (`180592` B, advertencia no bloqueante `continuous_agg` documentada); `restore-test.sh` verificó `3/3` esquemas (`analytics`, `iot`, `public`) y `5/5` conteos iguales (`sales_orders: 0=0`, `batches: 4=4`, `telemetry_climate: 2=2`, `demand_forecast_14d: 24=24`, `diagnostic_correlations: 3=3`) |
| **Carpeta local para logs de Docker Desktop** | Auto 2 (`ops/`) | ✅ Completado | 30 Dic 2026 | `team-automation/ops/logs/` creada (excluida por `.gitignore` raíz `logs/` y `*.log`) |

---

## Bloque Día 3–4 (30–31 Dic)

> *Tareas faltantes y dependencias exclusivas de `ops/`.* *(Al cierre de este bloque se moverán a `Bloque de tareas completadas`.)*

### 1. Tareas faltantes propias de `ops/`

| Tarea `ops/` | Prioridad | Estado | Criterio de cierre |
|---|---|---|---|
| **Despliegue Cloud HTTPS (`OPS-01` — `docker-compose.prod.yml` + `Caddyfile`)** | Alta | ⏳ Config lista y Trivy 4/4 ejecutado *(deploy VPS pendiente)* | `docker-compose.prod.yml` (`COMPOSE PROD OK`) y `caddy/Caddyfile` (`Valid configuration` vía `caddy:2-alpine`; el aviso en línea 7 de VS Code es falso positivo de **PowerShell**). Trivy `OPS-04`: `ai-assistant-svc` **`0/0`**, `iot-ingestion-svc` **`0/0`**, `backend` **`3` HIGH / `0` CRIT**, `emqx:5.8.4` **`66` HIGH / `8` CRIT** *(upstream `debian 12.8`)*. Falta solo servidor/dominio Cloud (`PUBLIC_DOMAIN`) y TLS real `443`/`8883` |

### 2. Dependencias de otros equipos requeridas por `ops/`

- **Líder del Proyecto:** definir política de **`origin/develop`** (`83f2b6f`) y confirmar servidor/dominio Cloud (`PUBLIC_DOMAIN`) para el despliegue HTTPS.
- **Equipo 1 — Core (`team-core/backend` + `web`):** `docker-compose.ops-integration.yml` y OTLP HTTP ya verificados en vivo (`kakao-backend` `healthy`); revisar las **`3` alertas `HIGH` (`0` `CRITICAL`)** de Trivy en `backend-backend` (`alpine 3.25.1`) y avisar si cambia algún puerto o variable `.env`.
- **Equipo 2 — Auto 1 (`emqx/` + `iot-ingestion-svc/`):** integración local en `kakao-nexus-net` ya verificada en vivo (`13/13`, `5/5` paneles IoT, `iot-ingestion-svc` **`0/0`** en Trivy). Falta confirmar IP/dominio Cloud para certificados TLS `8883` reales, corregir `OPENSSL_CONF` en `bootstrap-emqx.ps1` en Windows y evaluar bump de `emqx/emqx:5.8.4` (`66` HIGH / `8` CRIT upstream en `debian 12.8`).
- **Equipo 3 — Docs/QA:** registrar evidencia formal de re-verificación sobre Grafana `v4` (`18` paneles, `8/8` base + `5/5` IoT con datos), reporte Trivy `OPS-04` de las 4 capas (ya en `OPS_GUIDE.md`) y cierre de `QA-10` con el log de los `3` esquemas.
