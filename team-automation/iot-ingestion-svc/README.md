# `team-automation/iot-ingestion-svc/` — Servicio Desacoplado de Ingesta IoT y Motor de Reglas

Servicio Node.js 24 LTS + TypeScript desacoplado del Core NestJS que consume telemetría y eventos biométricos desde **EMQX 5.8 (MQTT 5.0, `clean_start=false`)** y ejecuta el pipeline estricto de 6 pasos definido en DOC-03 §4:

1. **Validación estricta Zod (`.strict()`)** usando `@kakao-nexus/contracts` → payloads malformados o con campos prohibidos van sanitizados a `iot.iot_dead_letter`.
2. **Validación de identidad y rango físico** (`device_id` activo + coincidencia con tópico + rangos válidos `[-10, 60] °C` y `[0, 100] %`).
3. **Detección de telemetría tardía (`is_late`)**: marca mensajes `replayed: true` o con desfase > `5 min` para persistir histórico sin disparar falsas alertas en vivo.
4. **Deduplicación idempotente en Redis (`SET NX EX 86400`)** por `message_id` incrementando la métrica OTel `iot_duplicate_total`.
5. **Persistencia histórica en TimescaleDB (esquema exclusivo `iot`)**:
   - `iot.telemetry_climate` (conserva las 6 columnas exactas consultadas por Core: `ts, device_id, site_id, warehouse_id, temperature_c, humidity_pct`)
   - `iot.telemetry_door_stock`
   - `iot.biometric_events` (minimizado: sin imágenes ni `template_hash` completo)
   - `iot.iot_dead_letter` (payload sanitizado)
6. **Motor de 4 Reglas Dinámicas + Recarga en Caliente (`rules.updated` vía RabbitMQ)**:
   - `R-CLIM-01` → `POST /api/v1/internal/iot/quarantine`
   - `R-BIO-02` → `POST /api/v1/internal/biometric/access` + comando `ALARM_ON` hacia `bio-01/cmd`
   - `R-BIO-03` → `POST /api/v1/internal/approvals/biometric-sign`
   - `R-OPS-04` → `POST /api/v1/internal/iot/operational-alert`
   - Broadcast en vivo al Digital Twin 2D/3D vía `POST /api/v1/internal/iot/telemetry-push`

## Comandos

```powershell
Copy-Item team-automation\iot-ingestion-svc\.env.example team-automation\iot-ingestion-svc\.env
npm --prefix team-automation/iot-ingestion-svc install
npm --prefix team-automation/iot-ingestion-svc run build
npm --prefix team-automation/iot-ingestion-svc test

# Aplicar DDL esquema iot manualmente (tambien se ejecuta al arrancar si RUN_DDL_ON_BOOT=true)
npm --prefix team-automation/iot-ingestion-svc run db:migrate

# Pruebas MQTT 5.0 + ACL + QoS 0/1/2 en vivo (requiere EMQX 5.8 levantado)
npm --prefix team-automation/iot-ingestion-svc run test:mqtt-live
```
