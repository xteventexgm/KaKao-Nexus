# Pendientes y Dependencias — Equipo 2 / Auto 1 (IoT, Biometría `bio-01` & EMQX)

> **Ámbito:** únicamente carpetas de Auto 1 (`team-automation/emqx/`, `iot-biometric-device/`, `iot-simulators/`, `iot-ingestion-svc/`).  
> **Última revisión:** 30 de diciembre de 2026 (`fix/iot-audit-remediation` sobre `origin/main` `ed2bfb7`).  
> **Referencias auditadas:** `docs-global/team-automation/AUDITORIA_IOT_BIOMETRIA_EMQX.md` y `team-docs-qa/qa/retest-iot-c6f2361.md`.

---

## 1. Tareas y Correcciones Completadas en Código

| Entregable / Corrección | Estado | Evidencia / Ubicación |
|---|---|---|
| **Implementación base de los 4 módulos Auto 1** (`emqx`, `iot-biometric-device`, `iot-simulators`, `iot-ingestion-svc`) | ✅ Integrado en `main` | PR #8 y PR #9 (`c6f2361`, `f8277ba`), `12/12` pruebas unitarias/contrato PASS |
| **Validación QA-02 (clima simulado) y QA-09 (MQTT/ACL/TLS/sesión)** | ✅ Verificado por Equipo 3 | `team-docs-qa/qa/retest-iot-c6f2361.md` (`14/14` QA-02 + `4/4` ACL/TLS + `7/7` ingesta + `8/8` sesión) |
| **Fix QA EMQX #1 (`node.data_dir`)** | ✅ Corregido en `fix/iot-audit-remediation` | `team-automation/emqx/emqx.conf` (`node { data_dir = "/opt/emqx/data" }`) |
| **Fix QA EMQX #2 (Healthcheck HTTP + montaje TLS sin `ca.key`)** | ✅ Corregido en `fix/iot-audit-remediation` | `team-automation/emqx/docker-compose.emqx.yml` (chequeo Bash `/dev/tcp/127.0.0.1/18083` + 3 archivos TLS `:ro`) |
| **Estrategia MQTTS `8883` Cloud (`IOT-05`)** | ✅ Documentado y listo | `team-automation/emqx/docker-compose.emqx-prod.yml` + `team-automation/emqx/docs/MQTTS_CLOUD_TLS_STRATEGY.md` |
| **Endurecimiento Dockerfile + Compresión TimescaleDB + Suite `mqtt-live` (`IOT-03`, `IOT-05`)** | ✅ Corregido en `fix/iot-audit-remediation` | `apk upgrade --no-cache`, compresión 7 d en `01_init_iot_hypertables.sql`, LWT QoS 0 y `clean_start=false` en `test/mqtt-live.test.ts` |
| **Runners guiados con evidencia JSON sanitizada (`IOT-01..IOT-04`)** | ✅ Implementado y compilado | `bio:qa:03` / `qa:03-local`, `sim:seed-burst`, `qa:r-ops-04`, `qa:unexpected-change` |

---

## 2. Pendientes de Ejecución en Vivo (Sesión Integrada con Equipos)

| ID Auditoría | Prioridad | Qué falta ejecutar en vivo | Equipos involucrados |
|---|:---:|---|---|
| **IOT-01 (`QA-03`)** | **P0 (BLOQUEANTE)** | Correr `npm --prefix team-automation/iot-biometric-device run qa:03` con el lector físico **SecuGen Hamster Plus** conectado al stack compartido: SoD (`EMP-MCH-001` → `403`), 3 huellas no registradas (`R-BIO-02` → bloqueo `BOD-MCH-A` + LED `ALARM_ON`), firma real `EMP-GER-001` (`APR-2027-0042` → `BIOMETRIC_PHYSICAL`) y replay offline SQLite (`replayed: true`). | Auto 1 + Dev 1 + Dev 2 + Eq. 3 |
| **IOT-02 (`R-OPS-04`)** | **P0** | Correr `npm --prefix team-automation/iot-simulators run qa:r-ops-04` una vez Dev 1 despliegue `BE-01` (broadcast WS `alert.triggered` y dedup en `handleOperationalAlert`). | Auto 1 + Dev 1 + Eq. 3 |
| **IOT-03 (Tráfico `iot.*`)** | **P1** | Correr `sim:seed-burst` y mantener `sim:fleet` durante las pruebas de BI (`bi-analytics/etl/run_etl.py`), Grafana `v4` (`kakao_nexus_iot_*`) y curvas QR en Web/Móvil. | Auto 1 + Auto 2 (BI/Ops) + Dev 2 |
| **IOT-04 (Cambio `< 60 s`)** | **P1** | Ejecutar `npm --prefix team-automation/iot-simulators run qa:unexpected-change` junto con Eq. 3 y registrar el tiempo real en `guion-defensa.md`. | Auto 1 + Eq. 3 |
| **IOT-05 (Trivy `iot-ingestion-svc`)** | **P1** | Reconstruir imagen `iot-ingestion-svc` con `apk upgrade --no-cache` y ejecutar escaneo Trivy con Eq. 3; integrar `docker-compose.emqx-prod.yml` en el despliegue Cloud de Auto 2. | Auto 1 + Auto 2 (Ops) + Eq. 3 |

---

## 3. Dependencias Solicitadas a Otros Equipos

- **De Equipo 1 (`Dev 1` Backend):** cerrar **`BE-01`** (`handleOperationalAlert` con dedup Redis + emisión WS `alert.triggered`) antes de cerrar evidencia visual de `IOT-02` (`R-OPS-04`).
- **De Equipo 2 (`Auto 2` Ops / BI):** confirmar IP/dominio Cloud o VPN para certificados MQTTS `8883` (`MQTTS_CLOUD_TLS_STRATEGY.md`) y re-ejecutar `bi-analytics/etl/run_etl.py` tras correr `sim:seed-burst` y `qa:03`.
- **De Equipo 3 (`Docs/QA`):** coordinar ventana de sesión para **`QA-03`** físico, retest de EMQX con el fix `node.data_dir`/healthcheck, escaneo Trivy de `iot-ingestion-svc` y archivo de las evidencias sanitizadas en `team-docs-qa/qa/evidence/`.
