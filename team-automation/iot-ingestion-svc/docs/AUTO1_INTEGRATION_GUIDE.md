# Guía de Integración — Equipo 2 / Auto 1 (IoT, Biometría Física & Reglas)

> **Rama:** `feat/iot-biometric-platform`  
> **Alcance estricto (Auto 1):** `team-automation/emqx/`, `team-automation/iot-biometric-device/`, `team-automation/iot-simulators/` y `team-automation/iot-ingestion-svc/`.  
> **Sin modificaciones fuera de alcance:** no se alteró `packages/contracts/`, `team-core/`, `team-docs-qa/` ni `team-automation/ops/`.

---

## 1. Hardware Biométrico Físico Verificado (`bio-01` — Camino B)

- **Modelo físico real:** **SecuGen Hamster Plus** (`FDU03` / `SecuGen USB SDU03M`, `VID_1162&PID_0322`).
- **Conexión:** USB directo a PC Windows x64 (driver `SGFu03x64.dll` en `System32` + SecuGen FDx SDK Pro v4.3.1 x64 extraído localmente a `sdk/x64/`, ignorado por Git).
- **Resolución comprobada en vivo:** `260×300 px`, `500 DPI`, Firmware `0x106`.
- **Privacidad (Regla de Oro Biométrica):** las imágenes ópticas se destruyen en RAM (`Array.Clear`) tras extraer la plantilla SG400, las plantillas enroladas se guardan **exclusivamente** en SQLite local (`data/bio01.sqlite`, ignorado por Git), y por MQTT 5.0 QoS 2 únicamente viajan `employee_code` + `template_hash` (`sha256:<64 hex>`), validados con `BiometricEventPayloadSchema` (`.strict()`).
- **Doble función SIG:**
  - `ACCESS`: acceso a `BOD-MCH-A` (3 rechazos en 2 min → `R-BIO-02` → alerta crítica + `dispatchBlocked = true` + comando `ALARM_ON` que enciende el LED óptico físico del Hamster Plus).
  - `APPROVAL_SIGN`: firma física en vivo de aprobaciones críticas (ej. `APR-2027-0042` para `OC-2027-0042`), validando SoD en NestJS.
- **Resiliencia offline:** LWT en `aureakakao/mch/biometric/bio-01/status` (QoS 0 retain) + cola FIFO en SQLite que reenvía eventos con `replayed: true` al reconectar.

---

## 2. Broker EMQX 5.8 LTS, Tópicos, QoS y ACL (`team-automation/emqx/`)

- **Imagen:** `emqx/emqx:5.8.4` unida a la red externa `kakao-nexus-net` (`docker-compose.emqx.yml`).
- **Puertos:** `1883` (MQTT dev interno), `8883` (MQTTS TLS v1.2/v1.3 con certificados generados localmente vía `scripts/bootstrap-emqx.ps1`), `18083` (Dashboard EMQX).
- **Seguridad sin secretos en Git:** `.env`, `bootstrap_users.json` y `certs/` están ignorados en `.gitignore`.
- **Tabla de Tópicos y ACL (`acl.conf` termina en `{deny, all}.`):**

| Usuario MQTT | Publicar permitido | Suscribir permitido | QoS | Retain |
|---|---|---|---|---|
| `bio-01` | `aureakakao/mch/biometric/bio-01/{event,status}` | `aureakakao/mch/biometric/bio-01/cmd` | `2` (`event`), `0` (`status`) | Sí (`status`) |
| `env-01..03` | `aureakakao/{mch,gye,uio}/climate/env-0X/{telemetry,status}` | `.../cmd` | `1` (`telemetry`), `0` (`status`) | Sí (`status`) |
| `door-01..02` | `aureakakao/{mch,uio}/door/door-0X/{event,status}` | `.../cmd` | `1` (`event`), `0` (`status`) | Sí (`status`) |
| `stock-01` | `aureakakao/gye/stock/stock-01/{event,status}` | `.../cmd` | `1` (`event`), `0` (`status`) | Sí (`status`) |
| `svc-ingestion` | `aureakakao/+/+/+/cmd` | `aureakakao/+/+/+/{telemetry,event,status}` | `0/1/2` | No |
| *(cualquier otro)* | **DENEGADO (`{deny, all}.`)** | **DENEGADO (`{deny, all}.`)** | — | — |

---

## 3. DDL TimescaleDB Esquema `iot` (Para Core, BI Auto 2 y QA Equipo 3)

Archivo fuente: [`../sql/01_init_iot_hypertables.sql`](../sql/01_init_iot_hypertables.sql). Se ejecuta automáticamente al iniciar `iot-ingestion-svc` (`RUN_DDL_ON_BOOT=true`) o manualmente con `npm run db:migrate`.

| Tabla / Hypertable | Clave temporal | Columnas clave | Consumidores |
|---|---|---|---|
| `iot.telemetry_climate` | Hypertable `ts` | `ts, device_id, site_id, warehouse_id, temperature_c, humidity_pct` *(exactas para Core)* + `message_id, battery_pct, replayed, is_late, ingested_at` | Core (`ErpService`, `KPI-09`), Auto 2 BI (`fact_iot_hourly`) |
| `iot.telemetry_door_stock` | Hypertable `ts` | `ts, message_id, device_id, site_id, warehouse_id, event_type, door_open_seconds, hopper_level_pct, replayed, is_late` | Auto 2 BI (`fact_iot_hourly`, Drill-down 2) |
| `iot.biometric_events` | Hypertable `ts` | `ts, message_id, device_id, site_id, warehouse_id, event_type, mode, employee_code, confidence, consecutive_failures, approval_id, replayed, is_late` *(sin hash ni imagen)* | Auto 2 BI (`fact_biometric_events`), QA |
| `iot.iot_dead_letter` | Tabla `id BIGSERIAL` | `id, received_at, topic, device_id, reason, sanitized_payload (JSONB redactado), trace_id` | Ops / QA |

---

## 4. Integración con Otros Equipos

### Para Equipo 1 (Core Backend / Web / Móvil)
- `iot-ingestion-svc` consume exclusivamente los 5 endpoints existentes `/api/v1/internal/*` enviando `x-internal-api-key` y `X-Trace-Id` con esquemas `@kakao-nexus/contracts`.
- Escucha el exchange RabbitMQ `kakao.events` con routing key `rules.updated` para recargar `R-CLIM-01..R-OPS-04` en `< 1 s` sin reiniciar contenedores.
- Empuja telemetría cada `5 s` al Digital Twin 2D/3D vía `/api/v1/internal/iot/telemetry-push`.

### Para Equipo 2 / Auto 2 (Ops / BI / Observabilidad)
- Contenedores unidos a `kakao-nexus-net` (`docker-compose.emqx.yml` y `docker-compose.iot-ingestion.yml`) sin duplicar Postgres, Redis ni RabbitMQ.
- `Dockerfile` endurecido con `node:24-alpine`, usuario `node` y sin `npm`/`npx`/`yarn` global (alineado con `H-08`).
- Exporta OTLP HTTP hacia `http://otel-collector:4318` con `OTEL_SERVICE_NAME=kakao-nexus-iot-ingestion` y métricas de baja cardinalidad: `iot_messages_ingested_total`, `iot_duplicate_total`, `iot_dead_letter_total`, `iot_rules_triggered_total`, `iot_late_messages_total`.

### Para Equipo 3 (Docs / QA — `REQ-QA-08`)
- Pruebas automatizadas locales verificadas (sin mockear contratos):
  - `iot-biometric-device`: `3/3` PASS + verificación hardware físico SecuGen Hamster Plus.
  - `iot-simulators`: `2/2` PASS + 8 comandos Chaos CLI (`excursion`, `door`, `hopper`, `duplicate`, `out-of-range`, `malformed`, `late`, `lwt`).
  - `iot-ingestion-svc`: `7/7` PASS cubriendo los 6 pasos del pipeline, las 4 reglas dinámicas, recarga en caliente y sanitización dead-letter.
- Suite MQTT 5.0 en vivo lista para ejecutar sobre EMQX levantado: `npm --prefix team-automation/iot-ingestion-svc run test:mqtt-live` (incluye auth negativa, ACL `{deny, all}.`, QoS 0/1/2, LWT abrupto y sesión persistente `clean_start=false` con exportación JSON sanitizada vía `MQTT_EVIDENCE_OUT`).

---

## 5. Respuesta a Auditoría Global (`docs-global/team-automation/AUDITORIA_IOT_BIOMETRIA_EMQX.md`) y Retest QA (`retest-iot-c6f2361.md`)

- **Rama de remediación:** `fix/iot-audit-remediation` (base `main` `ed2bfb7`, fecha `2026-12-30`).

| Hallazgo / ID | Corrección implementada en código | Estado / Siguiente paso en vivo |
|---|---|---|
| **QA EMQX #1 (`node.data_dir`)** | Agregado `node { data_dir = "/opt/emqx/data" }` en `team-automation/emqx/emqx.conf` (elimina `call_hocon_failed`). | ✅ Corregido en código (listo para retest Docker). |
| **QA EMQX #2 (Healthcheck + TLS)** | Reemplazado healthcheck por chequeo HTTP Bash `/dev/tcp/127.0.0.1/18083` (`200 OK` + `is started`) y montaje TLS exclusivo de `ca.crt`, `server.crt` y `server.key` (sin `ca.key`) en `docker-compose.emqx.yml`. | ✅ Corregido en código (listo para retest Docker). |
| **IOT-01 (`QA-03` físico `bio-01`)** | Creado ejecutor guiado `npm --prefix team-automation/iot-biometric-device run qa:03` (y `qa:03-local`) que guía las lecturas físicas reales de SoD (`EMP-MCH-001`), 3 fallos `R-BIO-02`, firma `R-BIO-03` (`APR-2027-0042`) y cola offline SQLite, exportando evidencia JSON sanitizada. | ⏳ Listo para ejecutar en sesión coordinada con Dev 1/2 y Eq. 3 (nunca simular huella). |
| **IOT-02 (`R-OPS-04`)** | Creado ejecutor `npm --prefix team-automation/iot-simulators run qa:r-ops-04` (publica `door-01` `148 s` + `stock-01` `14.5%`, verifica alertas/reposición en Core y guarda evidencia JSON). | ⏳ Listo para ejecutar sobre el stack integrado tras `BE-01`. |
| **IOT-03 (`iot.*` poblado para BI/Web/Grafana)** | Agregadas políticas de compresión TimescaleDB de 7 días en `01_init_iot_hypertables.sql` y comando `npm --prefix team-automation/iot-simulators run sim:seed-burst` (además de `sim:fleet`). | ⏳ Listo para poblar la BD compartida y re-ejecutar `bi-analytics/etl/run_etl.py`. |
| **IOT-04 (Cambio inesperado `< 60 s`)** | Creado cronómetro automatizado `npm --prefix team-automation/iot-simulators run qa:unexpected-change` (`PATCH /rules/R-CLIM-01` `22→19 °C` → `rules.updated` → lectura `20.5 °C` → verificación alerta → restauración automática + JSON cronometrado). | ⏳ Listo para correr con Eq. 3 y registrar el tiempo en `guion-defensa.md`. |
| **IOT-05 (Trivy `H-08` y MQTTS `8883` Cloud)** | Agregado `apk upgrade --no-cache` en `iot-ingestion-svc/Dockerfile`, creado overlay `team-automation/emqx/docker-compose.emqx-prod.yml` (publica solo `8883` TLS) y guía `team-automation/emqx/docs/MQTTS_CLOUD_TLS_STRATEGY.md` para Auto 2; `npm audit --omit=dev` confirmado únicamente con la excepción monorepo `zod@3.24.2`. | ✅ Código y estrategia listos; pendiente escaneo Trivy en imagen reconstruida por Eq. 3. |
