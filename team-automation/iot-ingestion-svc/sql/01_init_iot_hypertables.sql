-- ==============================================================================
-- KAKAO NEXUS — Esquema IoT (Propiedad exclusiva Auto 1 / TimescaleDB PG 18)
--
-- Aislamiento estricto:
--   * NO modifica tablas del esquema `public` (propiedad de Core / Prisma).
--   * NO modifica tablas del esquema `analytics` (propiedad de Auto 2 / BI).
--   * `iot.telemetry_climate` conserva las 6 columnas exactas consultadas por
--     team-core/backend (ErpService y DashboardService KPI-09):
--       ts, device_id, site_id, warehouse_id, temperature_c, humidity_pct
-- ==============================================================================

CREATE EXTENSION IF NOT EXISTS timescaledb;
CREATE SCHEMA IF NOT EXISTS iot;

-- 1. Hypertable de telemetria climatica (env-01..03)
CREATE TABLE IF NOT EXISTS iot.telemetry_climate (
  ts            TIMESTAMPTZ      NOT NULL,
  device_id     TEXT             NOT NULL,
  site_id       TEXT             NOT NULL,
  warehouse_id  TEXT             NOT NULL,
  temperature_c DOUBLE PRECISION NOT NULL,
  humidity_pct  DOUBLE PRECISION NOT NULL,
  message_id    UUID             NOT NULL,
  battery_pct   DOUBLE PRECISION,
  replayed      BOOLEAN          NOT NULL DEFAULT FALSE,
  is_late       BOOLEAN          NOT NULL DEFAULT FALSE,
  ingested_at   TIMESTAMPTZ      NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_climate_temp_range CHECK (temperature_c BETWEEN -10 AND 60),
  CONSTRAINT chk_climate_humidity_range CHECK (humidity_pct BETWEEN 0 AND 100)
);

SELECT create_hypertable('iot.telemetry_climate', 'ts', if_not_exists => TRUE);

CREATE INDEX IF NOT EXISTS idx_telemetry_climate_device_ts
  ON iot.telemetry_climate (device_id, ts DESC);

CREATE INDEX IF NOT EXISTS idx_telemetry_climate_site_ts
  ON iot.telemetry_climate (site_id, ts DESC);

CREATE INDEX IF NOT EXISTS idx_telemetry_climate_warehouse_ts
  ON iot.telemetry_climate (warehouse_id, ts DESC);

CREATE UNIQUE INDEX IF NOT EXISTS uq_telemetry_climate_msg_ts
  ON iot.telemetry_climate (message_id, ts);

-- 2. Hypertable de sensores de puerta y tolva (door-01..02, stock-01)
CREATE TABLE IF NOT EXISTS iot.telemetry_door_stock (
  ts                TIMESTAMPTZ      NOT NULL,
  message_id        UUID             NOT NULL,
  device_id         TEXT             NOT NULL,
  site_id           TEXT             NOT NULL,
  warehouse_id      TEXT             NOT NULL,
  event_type        TEXT             NOT NULL,
  door_open_seconds DOUBLE PRECISION,
  hopper_level_pct  DOUBLE PRECISION,
  replayed          BOOLEAN          NOT NULL DEFAULT FALSE,
  is_late           BOOLEAN          NOT NULL DEFAULT FALSE,
  ingested_at       TIMESTAMPTZ      NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_door_stock_event_type CHECK (event_type IN ('DOOR_OPEN', 'DOOR_CLOSE', 'HOPPER_LEVEL')),
  CONSTRAINT chk_hopper_range CHECK (hopper_level_pct IS NULL OR (hopper_level_pct BETWEEN 0 AND 100))
);

SELECT create_hypertable('iot.telemetry_door_stock', 'ts', if_not_exists => TRUE);

CREATE INDEX IF NOT EXISTS idx_telemetry_door_stock_device_ts
  ON iot.telemetry_door_stock (device_id, ts DESC);

CREATE INDEX IF NOT EXISTS idx_telemetry_door_stock_site_ts
  ON iot.telemetry_door_stock (site_id, ts DESC);

CREATE UNIQUE INDEX IF NOT EXISTS uq_telemetry_door_stock_msg_ts
  ON iot.telemetry_door_stock (message_id, ts);

-- 3. Hypertable de eventos biometricos minimizados (bio-01)
-- Privacidad: NO almacena imagenes crudas ni template_hash completo.
CREATE TABLE IF NOT EXISTS iot.biometric_events (
  ts                   TIMESTAMPTZ NOT NULL,
  message_id           UUID        NOT NULL,
  device_id            TEXT        NOT NULL,
  site_id              TEXT        NOT NULL,
  warehouse_id         TEXT        NOT NULL,
  event_type           TEXT        NOT NULL,
  mode                 TEXT        NOT NULL,
  employee_code        TEXT,
  confidence           INTEGER     NOT NULL,
  consecutive_failures INTEGER     NOT NULL DEFAULT 0,
  approval_id          TEXT,
  replayed             BOOLEAN     NOT NULL DEFAULT FALSE,
  is_late              BOOLEAN     NOT NULL DEFAULT FALSE,
  ingested_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_bio_event_type CHECK (event_type IN ('FINGERPRINT_MATCH', 'FINGERPRINT_DENIED', 'TAMPER')),
  CONSTRAINT chk_bio_mode CHECK (mode IN ('ACCESS', 'APPROVAL_SIGN')),
  CONSTRAINT chk_bio_confidence CHECK (confidence BETWEEN 0 AND 100)
);

SELECT create_hypertable('iot.biometric_events', 'ts', if_not_exists => TRUE);

CREATE INDEX IF NOT EXISTS idx_biometric_events_device_ts
  ON iot.biometric_events (device_id, ts DESC);

CREATE INDEX IF NOT EXISTS idx_biometric_events_site_ts
  ON iot.biometric_events (site_id, ts DESC);

CREATE UNIQUE INDEX IF NOT EXISTS uq_biometric_events_msg_ts
  ON iot.biometric_events (message_id, ts);

-- 4. Dead-letter sanitizado para payloads malformados o fuera de rango fisico
CREATE TABLE IF NOT EXISTS iot.iot_dead_letter (
  id                BIGSERIAL   PRIMARY KEY,
  received_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  topic             TEXT        NOT NULL,
  device_id         TEXT,
  reason            TEXT        NOT NULL,
  sanitized_payload JSONB,
  trace_id          TEXT
);

CREATE INDEX IF NOT EXISTS idx_iot_dead_letter_received
  ON iot.iot_dead_letter (received_at DESC);

-- 5. Politicas de compresion TimescaleDB por device_id (DOC-03 §4 Paso 5)
-- Envueltas en bloque defensivo para mantener idempotencia y compatibilidad
-- con entornos donde TimescaleDB community/apache limite compresion avanzada.
DO $$
BEGIN
  ALTER TABLE iot.telemetry_climate SET (
    timescaledb.compress,
    timescaledb.compress_segmentby = 'device_id',
    timescaledb.compress_orderby = 'ts DESC'
  );
  PERFORM add_compression_policy('iot.telemetry_climate', INTERVAL '7 days', if_not_exists => TRUE);

  ALTER TABLE iot.telemetry_door_stock SET (
    timescaledb.compress,
    timescaledb.compress_segmentby = 'device_id',
    timescaledb.compress_orderby = 'ts DESC'
  );
  PERFORM add_compression_policy('iot.telemetry_door_stock', INTERVAL '7 days', if_not_exists => TRUE);

  ALTER TABLE iot.biometric_events SET (
    timescaledb.compress,
    timescaledb.compress_segmentby = 'device_id',
    timescaledb.compress_orderby = 'ts DESC'
  );
  PERFORM add_compression_policy('iot.biometric_events', INTERVAL '7 days', if_not_exists => TRUE);
EXCEPTION
  WHEN OTHERS THEN
    RAISE NOTICE 'Compresion TimescaleDB omitida (no bloqueante): %', SQLERRM;
END
$$;
