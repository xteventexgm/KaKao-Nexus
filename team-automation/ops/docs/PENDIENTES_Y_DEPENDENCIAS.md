# Pendientes y Dependencias — `team-automation/ops/`

> **Ámbito:** únicamente tareas y dependencias propias del flujo de **`team-automation/ops/`** (Docker, red `kakao-nexus-net`, OpenTelemetry, Grafana Stack, backups/restore, seguridad de despliegue y HTTPS).  
> **Última revisión:** 31 de diciembre de 2026 (`origin/main` `7ca2c50` — PR #17 `OPS-01` y PR #18 `BE-01..BE-05` mergeados; **`BE-04` reconstruido en Cloud con Trivy `3 HIGH → 0`** y **Metabase `/bi` publicado en Cloud**).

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
| **Escaneo de seguridad Trivy 4/4 (`OPS-04`)** | Auto 2 (`ops/`) | ✅ Completado | 30–31 Dic 2026 | `ai-assistant-svc` **`0/0`**, `iot-ingestion-svc` **`0/0`**, `backend-backend:latest` **`0/0`** *(bajó `3 HIGH → 0` tras `BE-04`)*, `emqx:5.8.4` `66 HIGH / 8 CRIT` upstream `debian 12.8` (ver `OPS_GUIDE.md` §4.3) |
| **Despliegue Cloud HTTPS + MQTTS (`OPS-01`)** | Auto 2 (`ops/`) | ✅ Completado | 31 Dic 2026 | Oracle Cloud `us-ashburn-1` (`VM.Standard.E5.Flex`, Free Trial sin PAYG, `Ubuntu 24.04`), **`15/15` contenedores** en `kakao-nexus-net`. `https://kakao-nexus.duckdns.org/` (`200`, `TLS=0`), `/api/v1/health/ready` (`200`, `TLS=0`), `/bi/api/health` (`200`, `TLS=0`), HTTP→HTTPS (`308`), MQTTS `:8883` (**`Verify return code: 0 (ok)`**, `Let's Encrypt YE2`). Puertos internos `5432`/`6379`/`5672`/`3002`/`9090`/`1883`/`18083` **cerrados/filtrados** externamente |
| **Re-desplegar `kakao-backend` en Cloud y re-escanear Trivy (`BE-04`)** | Auto 2 (`ops/`) | ✅ Completado | 31 Dic 2026 | `git pull` a `7ca2c50` + rebuild `kakao-backend` (`healthy`, `busybox 1.38.0-r13`, `musl 1.2.6-r9`); Trivy en Cloud: **`backend-backend:latest (alpine 3.25.1)` → `0` HIGH / `0` CRITICAL** *(bajó `3 HIGH → 0`)* |
| **Automatizar ETL/ML + dashboard Metabase en la VM Cloud (`/bi`)** | Auto 2 (`ops/` + `bi/`) | ✅ Completado | 31 Dic 2026 | `run_etl.py` + `train_forecast.py` + `diagnostic_analysis.py` + `kakao_bi_ro` + Metabase `v0.66.4.4` (`10/10` tarjetas) publicados en **`https://kakao-nexus.duckdns.org/bi/public/dashboard/ebb3577f-5003-410e-b2c7-dc43bc26ba77`** (`HTTP 200`, `TLS=0`, `<base href="/bi/">`) |

---

## Bloque Día 3–4 (30–31 Dic)

> *Tareas faltantes y dependencias exclusivas de `ops/`.* *(Al cierre de este bloque se moverán a `Bloque de tareas completadas`.)*

### 1. Tareas faltantes propias de `ops/`

| Tarea `ops/` | Prioridad | Estado | Criterio de cierre |
|---|---|---|---|
| **Renovación automática de cert TLS hacia EMQX `8883` (mantenimiento post-demo)** | Baja | ⏳ Opcional | Cron mensual en la VM para copiar el cert renovado de Caddy hacia `team-automation/emqx/certs/` y recargar EMQX (el cert Let's Encrypt actual cubre sobradamente la defensa del 4–6 Ene) |

### 2. Dependencias de otros equipos requeridas por `ops/`

- **Líder del Proyecto:** definir política de **`origin/develop`** (`83f2b6f`). *(Dominio y servidor Cloud `OPS-01` ya operativos en `https://kakao-nexus.duckdns.org`.)*
- **Equipo 1 — Core (`team-core/backend` + `web`):** PR #18 (`7ca2c50`, `BE-01..BE-05`) **ya desplegado y verificado en Cloud** (`kakao-backend` `healthy`, Trivy **`0/0` HIGH/CRITICAL** tras `BE-04`).
- **Equipo 2 — Auto 1 (`emqx/` + `iot-ingestion-svc/`):** `emqx:5.8.4` e `iot-ingestion-svc` ya activos en Cloud con **TLS real Let's Encrypt en `8883`**; corregir `$resp` → `$$resp` en el healthcheck de `docker-compose.emqx.yml`, `OPENSSL_CONF` en `bootstrap-emqx.ps1` en Windows y evaluar bump de `emqx/emqx:5.8.4` (`66` HIGH / `8` CRIT upstream en `debian 12.8`).
- **Equipo 3 — Docs/QA:** registrar evidencia formal de **`OPS-01`** (`https://kakao-nexus.duckdns.org` + MQTTS `8883` + puertos internos cerrados), Grafana `v4` (`18` paneles), Trivy `OPS-04` (**3/4 imágenes propias en `0/0`**, incluyendo `backend-backend:latest` tras `BE-04`) y cierre de `QA-10` con el log de los `3` esquemas.
