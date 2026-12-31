# KAKAO NEXUS — Subsistema IoT y Biometría Física (`feat/iot-biometric-platform`)

> **Responsable:** Equipo 2 — Auto 1 (IoT, Biometría Física, EMQX & Motor de Reglas)  
> **Hardware real integrado:** Lector USB **SecuGen Hamster Plus** (`FDU03` / `SDU03M`, Camino B directo a PC — sin ESP32)  
> **Contratos compartidos:** `@kakao-nexus/contracts` (Zod `.strict()` — cero cambios fuera de las 4 carpetas Auto 1)

---

## 1. Estructura de la Rama IoT (4 Módulos)

| Carpeta | Responsabilidad | Stack |
|---|---|---|
| [`emqx/`](./emqx/README.md) | Broker **EMQX 5.8.4 LTS** (MQTT 5.0, TCP `1883`, MQTTS TLS `8883`), auth por dispositivo y `acl.conf` estricto (`{deny, all}.`) | Docker, EMQX 5.8, OpenSSL |
| [`iot-biometric-device/`](./iot-biometric-device/README.md) | Puente PC para el lector físico **`bio-01` (SecuGen Hamster Plus)**: captura/enrolamiento/matching 1:N local, MQTT 5.0 QoS 2, doble modo `ACCESS`/`APPROVAL_SIGN`, `cmd` remoto (LED) y cola offline SQLite | .NET 8 x64 (SecuGen FDx SDK Pro) + Node 24 TS + `node:sqlite` |
| [`iot-simulators/`](./iot-simulators/README.md) | Flota virtual autenticada (`env-01..03`, `door-01..02`, `stock-01`) + 8 escenarios de caos para defensa | Node 24 TS + MQTT 5.0 |
| [`iot-ingestion-svc/`](./iot-ingestion-svc/README.md) | Servicio desacoplado de ingesta (pipeline 6 pasos), DDL TimescaleDB `iot.*`, dedup Redis, **4 reglas dinámicas** con recarga en caliente (`rules.updated` RabbitMQ), puente Core `/api/v1/internal/*` y OpenTelemetry OTLP | Node 24 Alpine TS + `pg` + `ioredis` + `amqplib` + OTel |

---

## 2. Flujo de Datos (Fin a Fin)

```mermaid
flowchart LR
    BIO["SecuGen Hamster Plus (bio-01)\nPC Bridge + SQLite Offline Queue"] -->|"MQTTS/MQTT QoS 2\n(solo employee_code + sha256)"| EMQX["EMQX 5.8 LTS\n(Auth + ACL deny all)"]
    SIM["Simuladores\nenv-01..03, door-01..02, stock-01"] -->|"MQTT QoS 1 + LWT QoS 0"| EMQX
    EMQX -->|"clean_start=false\n(svc-ingestion)"| ING["iot-ingestion-svc\n(Pipeline 6 pasos + 4 Reglas)"]
    ING -->|"SET NX EX 86400"| RD[("Redis 7\nDedup message_id")]
    ING -->|"Hypertables iot.*"| PG[("PostgreSQL 18\n+ TimescaleDB")]
    ING -->|"x-internal-api-key\n/api/v1/internal/*"| CORE["Core Backend NestJS\n(ERP / SCM / Approvals / WS)"]
    MQ[["RabbitMQ\nkakao.events / rules.updated"]] -->|"Recarga en caliente <1s"| ING
    ING -.->|"OTLP HTTP :4318"| OTEL["OTel Collector\n(Grafana / Tempo / Prom)"]
```

> **Regla de Oro Biométrica:** Las imágenes del sensor se borran de RAM tras extraer la plantilla SG400, las plantillas viven **solo** en `iot-biometric-device/data/bio01.sqlite` (ignorado por Git) y por MQTT únicamente viajan `employee_code` + `template_hash` (`sha256:<64 hex>`).

---

## 3. Puesta en Marcha Rápida (Windows x64)

### 3.1 Compilar contratos compartidos (una sola vez)
```powershell
npm --prefix packages/contracts ci
npm --prefix packages/contracts run build
```

### 3.2 Lector biométrico físico `bio-01` (SecuGen Hamster Plus)
```powershell
# 1. Extraer DLLs x64 desde tu ZIP del FDx SDK Pro hacia sdk/x64/ (ignorado por Git)
npm --prefix team-automation/iot-biometric-device run setup:sdk

# 2. Compilar driver nativo .NET x64 e instalar dependencias Node 24
npm --prefix team-automation/iot-biometric-device run build:hardware
npm --prefix team-automation/iot-biometric-device install

# 3. Verificar conexión real del lector USB
npm --prefix team-automation/iot-biometric-device run hardware:info

# 4. Configurar .env local (sin subirlo a Git)
Copy-Item team-automation\iot-biometric-device\.env.example team-automation\iot-biometric-device\.env

# 5. Enrolar huella física y probar matching local (sin requerir Docker)
npm --prefix team-automation/iot-biometric-device run bio:enroll -- --employee EMP-GER-001 --name "Valeria Mendoza (GG)"
npm --prefix team-automation/iot-biometric-device run bio:verify-local

# 6. Ejecutar puente interactivo (o start:offline sin broker)
npm --prefix team-automation/iot-biometric-device start
```

### 3.3 Broker EMQX 5.8 LTS + Servicio de Ingesta (Docker sobre `kakao-nexus-net`)
```powershell
# 1. Configurar .env locales y generar usuarios + certificados MQTTS (8883)
Copy-Item team-automation\emqx\.env.example team-automation\emqx\.env
powershell -ExecutionPolicy Bypass -File team-automation/emqx/scripts/bootstrap-emqx.ps1

Copy-Item team-automation\iot-ingestion-svc\.env.example team-automation\iot-ingestion-svc\.env

# 2. Levantar EMQX e ingesta integrados a la red de Ops (`kakao-nexus-net`)
docker compose --env-file team-automation/emqx/.env -f team-automation/emqx/docker-compose.emqx.yml up -d
docker compose --env-file team-automation/iot-ingestion-svc/.env -f team-automation/iot-ingestion-svc/docker-compose.iot-ingestion.yml up -d --build
```

### 3.4 Simuladores y Escenarios de Caos (Defensa)
```powershell
Copy-Item team-automation\iot-simulators\.env.example team-automation\iot-simulators\.env
npm --prefix team-automation/iot-simulators install

npm --prefix team-automation/iot-simulators run sim:fleet          # Flota continua (6 sensores)
npm --prefix team-automation/iot-simulators run chaos:excursion    # R-CLIM-01: T=28.5 °C -> cuarentena + SCM
npm --prefix team-automation/iot-simulators run chaos:door         # R-OPS-04: puerta abierta > 120 s
npm --prefix team-automation/iot-simulators run chaos:hopper       # R-OPS-04: tolva < 20% -> reposición
npm --prefix team-automation/iot-simulators run chaos:duplicate    # Deduplicación Redis (3x mismo message_id)
npm --prefix team-automation/iot-simulators run chaos:out-of-range # Rango físico imposible -> dead-letter
npm --prefix team-automation/iot-simulators run chaos:malformed    # Campo extra -> Zod .strict() dead-letter
npm --prefix team-automation/iot-simulators run chaos:late         # Telemetría tardía (-15 min, is_late=true)
npm --prefix team-automation/iot-simulators run chaos:lwt          # Corte TCP abrupto -> LWT offline
```

---

## 4. Pruebas Automatizadas, Runners QA (`IOT-01..IOT-04`) y Verificación

```powershell
# Pruebas unitarias y de contratos (12/12 PASS — sin requerir Docker)
npm --prefix team-automation/iot-biometric-device test
npm --prefix team-automation/iot-simulators test
npm --prefix team-automation/iot-ingestion-svc test

# Pruebas MQTT 5.0 en vivo contra EMQX 5.8 (auth, ACL {deny, all}, QoS 0/1/2, LWT, sesión persistente)
npm --prefix team-automation/iot-ingestion-svc run test:mqtt-live

# IOT-01 (QA-03): Ejecutor físico real SecuGen bio-01 (SoD, 3 fallos R-BIO-02, firma APR-2027-0042, cola offline)
npm --prefix team-automation/iot-biometric-device run qa:03        # integrado (EMQX + Core)
npm --prefix team-automation/iot-biometric-device run qa:03-local  # solo hardware local (sin Docker)

# IOT-02 / IOT-03 / IOT-04: Runners automatizados con evidencia JSON sanitizada
npm --prefix team-automation/iot-simulators run sim:seed-burst      # IOT-03: puebla iot.* para BI/Grafana/Web
npm --prefix team-automation/iot-simulators run qa:r-ops-04         # IOT-02: door > 120 s + hopper < 20 %
npm --prefix team-automation/iot-simulators run qa:unexpected-change # IOT-04: cambio R-CLIM-01 cronometrado < 60 s
```

> **MQTTS `8883` en Cloud (`IOT-05`):** ver [`emqx/docker-compose.emqx-prod.yml`](./emqx/docker-compose.emqx-prod.yml) y [`emqx/docs/MQTTS_CLOUD_TLS_STRATEGY.md`](./emqx/docs/MQTTS_CLOUD_TLS_STRATEGY.md).

---

## 5. Esquema `iot` (TimescaleDB) y Reglas Dinámicas

- **DDL idempotente:** [`iot-ingestion-svc/sql/01_init_iot_hypertables.sql`](./iot-ingestion-svc/sql/01_init_iot_hypertables.sql)
  - `iot.telemetry_climate`: `ts, device_id, site_id, warehouse_id, temperature_c, humidity_pct` *(columnas exactas consumidas por Core `ErpService` y `KPI-09`)* + `message_id, battery_pct, replayed, is_late`.
  - `iot.telemetry_door_stock`: eventos `DOOR_OPEN`, `DOOR_CLOSE`, `HOPPER_LEVEL`.
  - `iot.biometric_events`: eventos minimizados (sin imagen ni `template_hash` completo).
  - `iot.iot_dead_letter`: rechazos con payload sanitizado (`[REDACTED]`).
- **4 Reglas Dinámicas (recarga en caliente vía RabbitMQ `rules.updated`):**
  - `R-CLIM-01` → `POST /api/v1/internal/iot/quarantine`
  - `R-BIO-02` → `POST /api/v1/internal/biometric/access` + comando `ALARM_ON` a `bio-01/cmd`
  - `R-BIO-03` → `POST /api/v1/internal/approvals/biometric-sign`
  - `R-OPS-04` → `POST /api/v1/internal/iot/operational-alert`

> Consulta detalles adicionales de integración con Core, Auto 2 (Ops/BI) y Equipo 3 (QA `REQ-QA-08`) en [`iot-ingestion-svc/docs/AUTO1_INTEGRATION_GUIDE.md`](./iot-ingestion-svc/docs/AUTO1_INTEGRATION_GUIDE.md).
