# Auditoría — IoT, Biometría Física `bio-01` & EMQX (`team-automation/`)

> **Responsable:** Equipo 2 — Auto 1  
> **Carpetas:** `team-automation/emqx/`, `iot-biometric-device/`, `iot-simulators/`, `iot-ingestion-svc/`  
> **Corte:** `2026-12-30` (`origin/main` `5e2556e`, PR #8 y #9 integrados)  
> **Estado general:** **~85 %** 🟡

---

## 1. Fortalezas Comprobadas

- **Hardware biométrico físico real (`bio-01` — Camino B):** lector USB **SecuGen Hamster Plus** (`FDU03` / `SDU03M`) integrado mediante helper `.NET 8 x64` + bridge `Node 24 TS` + cola offline `node:sqlite`.
  - Cumple la **Regla de Oro Biométrica**: imágenes destruidas en RAM (`Array.Clear`), plantillas SG400 solo en SQLite local (ignorado en Git) y por MQTT QoS 2 únicamente viajan `employee_code` + `template_hash` (`^sha256:[a-f0-9]{64}$`).
- **Broker EMQX 5.8.4 LTS (`emqx/`):** auth por dispositivo, `acl.conf` terminado en `{deny, all}.`, soporte TLS `8883` (`bootstrap-emqx.ps1`), sin secretos/certificados en Git.
- **Ingesta y reglas (`iot-ingestion-svc/`):**
  - Pipeline de 6 pasos con dedup Redis (`SET NX EX 86400`), DDL idempotente TimescaleDB `iot.*` (`telemetry_climate` con las 6 columnas exactas que consume Core, `telemetry_door_stock`, `biometric_events`, `iot_dead_letter` con `[REDACTED]`).
  - Recarga en caliente de `R-CLIM-01..R-OPS-04` vía RabbitMQ `kakao.events` / `rules.updated`.
  - Imagen `node:24-alpine` sin `npm`/`npx`/`yarn` global y métricas OTLP `iot_*` hacia `:4318`.
- **Simuladores (`iot-simulators/`):** flota `env-01..03`, `door-01..02`, `stock-01` + **8 comandos Chaos CLI**.
- **Evidencia local verificada por QA:**
  - `QA-02` (sensor simulado `env-02`): 14/14 API/MQTT + DB + UI Web + venta `409` PASS.
  - `QA-09` (transporte e ingesta): 4/4 ACL/TLS + 7/7 ingesta + 8/8 sesión PASS.
  - `12/12` pruebas unitarias/contratos locales reportadas.

---

## 2. Qué Falta y Qué Debe Mejorar

| ID | Prioridad | Área / Carpeta | Descripción | Acción Requerida |
|---|:---:|---|---|---|
| **IOT-01** | **P0 (BLOQUEANTE)** | `iot-biometric-device/` — **`QA-03`** | Aún **NO** existe evidencia E2E integrada con el lector **SecuGen Hamster Plus** físico real. `QA-03` es además la 3.ª prueba E2E obligatoria de DOC-04. | Coordinar sesión con Dev 1, Dev 2 y Eq. 3 para capturar evidencia fechada/sanitizada de: (1) firma física real de `APR-2027-0042` (`OC-2027-0042`, `BIOMETRIC_PHYSICAL`), (2) caso negativo SoD (`403`), (3) **3 huellas fallidas consecutivas (`R-BIO-02`)** bloqueando despacho en `BOD-MCH-A` + LED `ALARM_ON` + reflejo live en Web y Móvil, y (4) prueba de cola offline SQLite (`replayed: true`). **No simular huella como evidencia de `QA-03`.** |
| **IOT-02** | **P0** | `iot-simulators/` + `iot-ingestion-svc/` — **`R-OPS-04`** | Falta evidencia integrada de `door-01..02` (`DOOR_OPEN_EXCEEDED > 120 s`) y `stock-01` (`HOPPER_LOW < 20 %`) poblando `iot.telemetry_door_stock` y disparando alertas. | Ejecutar ambos escenarios chaos contra el stack integrado en cuanto Dev 1 aplique `BE-01` (broadcast WS `alert.triggered` en `handleOperationalAlert`) y guardar evidencia para `REQ-QA-08` y Drill-down 2 de BI. |
| **IOT-03** | **P1** | `iot.telemetry_climate` en entorno integrado | Sin tráfico continuo en la BD integrada, `GET /dashboard/kpis` emite warning Prisma `42P01`, `/batches/[code]` no muestra curva térmica y `analytics.fact_iot_hourly` queda vacío. | Confirmar ejecución de `01_init_iot_hypertables.sql` en el stack compartido y dejar corriendo `sim:fleet` durante las pruebas de BI, Web, Móvil y el ensayo general. |
| **IOT-04** | **P1** | Cambio inesperado `< 60 s` (`rules.updated`) | Falta **medición cronometrada real** del flujo completo: edición `R-CLIM-01` (`22 → 19 °C`) en `/settings/rules` → RabbitMQ `rules.updated` → recarga en `iot-ingestion-svc` → disparo de cuarentena. | Cronometrar con Equipo 3 y registrar el tiempo exacto en `guion-defensa.md` e `informe-iot.md`. |
| **IOT-05** | **P1** | Seguridad `H-08` y MQTTS producción | Falta escaneo Trivy de `iot-ingestion-svc/Dockerfile` y revisión `npm audit` de los 3 paquetes Node (`iot-biometric-device`, `iot-simulators`, `iot-ingestion-svc`); falta confirmar certificados TLS `8883` para Cloud. | Entregar estrategia de certs TLS/MQTTS a Auto 2 para `docker-compose.prod.yml` y coordinar Trivy con Equipo 3. |

---

## 3. Criterio de Cierre de Auto 1

1. Evidencia física real y sanitizada de **`QA-03`** (`R-BIO-02`, `R-BIO-03`, SoD, cola offline `replayed: true`) verificada por Equipo 3.
2. `iot.telemetry_climate` e `iot.telemetry_door_stock` poblados en la BD integrada (incluyendo `R-OPS-04`).
3. Tiempo real medido del cambio inesperado `< 60 s` (`rules.updated`).
4. Imagen `iot-ingestion-svc` escaneada con Trivy (sin hallazgos críticos).
