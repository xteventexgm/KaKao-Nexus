-- ==============================================================================
-- KAKAO NEXUS — Esquema Estrella Analitico (`analytics.*`)
-- Propiedad exclusiva: Equipo 2 / Auto 2 (BI, Metabase & ML)
--
-- Aislamiento estricto:
--   * NO modifica tablas de `public` (Core / Prisma) ni `iot` (Auto 1).
--   * Seudonimiza clientes (sin email/telefono/tax_id) y biometria (sin
--     template_hash ni imagenes ni employee_code crudo).
-- ==============================================================================

CREATE SCHEMA IF NOT EXISTS analytics;

-- ------------------------------------------------------------------------------
-- 1. DIMENSIONES
-- ------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS analytics.dim_date (
  date_key      INTEGER PRIMARY KEY,         -- YYYYMMDD
  full_date     DATE        NOT NULL UNIQUE,
  year_num      INTEGER     NOT NULL,
  quarter_num   INTEGER     NOT NULL,
  month_num     INTEGER     NOT NULL,
  month_name    TEXT        NOT NULL,
  iso_week      INTEGER     NOT NULL,
  day_of_month  INTEGER     NOT NULL,
  day_of_week   INTEGER     NOT NULL,        -- 1=Lunes .. 7=Domingo
  is_weekend    BOOLEAN     NOT NULL
);

CREATE TABLE IF NOT EXISTS analytics.dim_site (
  site_id     TEXT PRIMARY KEY,              -- SEDE-MCH, SEDE-GYE, SEDE-UIO
  site_name   TEXT    NOT NULL,
  city        TEXT    NOT NULL,
  role_desc   TEXT    NOT NULL,
  is_active   BOOLEAN NOT NULL DEFAULT TRUE,
  loaded_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS analytics.dim_product (
  product_id     TEXT PRIMARY KEY,
  sku            TEXT           NOT NULL UNIQUE,
  product_name   TEXT           NOT NULL,
  category       TEXT           NOT NULL,
  unit           TEXT           NOT NULL,
  unit_cost_usd  NUMERIC(12, 2) NOT NULL,
  unit_price_usd NUMERIC(12, 2) NOT NULL,
  min_stock_qty  NUMERIC(12, 3) NOT NULL,
  is_active      BOOLEAN        NOT NULL DEFAULT TRUE,
  loaded_at      TIMESTAMPTZ    NOT NULL DEFAULT NOW()
);

-- Cliente seudonimizado (cero PII: sin nombre real, tax_id, email ni telefono)
CREATE TABLE IF NOT EXISTS analytics.dim_customer (
  customer_id    TEXT PRIMARY KEY,
  customer_code  TEXT        NOT NULL UNIQUE,
  site_id        TEXT        NOT NULL REFERENCES analytics.dim_site(site_id),
  customer_type  TEXT        NOT NULL,       -- B2B | B2C
  segment        TEXT        NOT NULL,       -- ORO | PLATA | RIESGO
  is_active      BOOLEAN     NOT NULL DEFAULT TRUE,
  last_order_at  TIMESTAMPTZ,
  loaded_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ------------------------------------------------------------------------------
-- 2. TABLAS DE HECHOS
-- ------------------------------------------------------------------------------

-- Grano: 1 fila por item de venta (evita duplicar total_amount de sales_orders)
CREATE TABLE IF NOT EXISTS analytics.fact_sales (
  sales_item_id     TEXT PRIMARY KEY,
  sales_order_id    TEXT           NOT NULL,
  order_number      TEXT           NOT NULL,
  date_key          INTEGER        NOT NULL REFERENCES analytics.dim_date(date_key),
  site_id           TEXT           NOT NULL REFERENCES analytics.dim_site(site_id),
  customer_id       TEXT           NOT NULL REFERENCES analytics.dim_customer(customer_id),
  product_id        TEXT           NOT NULL REFERENCES analytics.dim_product(product_id),
  batch_id          TEXT           NOT NULL,
  batch_qr_code     TEXT           NOT NULL,
  order_status      TEXT           NOT NULL,
  invoice_status    TEXT,
  is_valid_sale     BOOLEAN        NOT NULL, -- TRUE si no es ANULADA/COMPENSADA
  is_invoiced       BOOLEAN        NOT NULL, -- TRUE si invoice_status = EMITIDA o order_status = FACTURADA
  qty               NUMERIC(12, 3) NOT NULL,
  unit_price_usd    NUMERIC(12, 2) NOT NULL,
  unit_cost_usd     NUMERIC(12, 2) NOT NULL,
  item_revenue_usd  NUMERIC(12, 2) NOT NULL,
  item_cost_usd     NUMERIC(12, 2) NOT NULL,
  item_margin_usd   NUMERIC(12, 2) NOT NULL,
  order_created_at  TIMESTAMPTZ    NOT NULL,
  loaded_at         TIMESTAMPTZ    NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_fact_sales_date_site
  ON analytics.fact_sales (date_key, site_id);
CREATE INDEX IF NOT EXISTS idx_fact_sales_product
  ON analytics.fact_sales (product_id);

-- Grano: 1 fila por movimiento de kardex
CREATE TABLE IF NOT EXISTS analytics.fact_inventory_movements (
  movement_id      TEXT PRIMARY KEY,
  date_key         INTEGER        NOT NULL REFERENCES analytics.dim_date(date_key),
  site_id          TEXT           NOT NULL REFERENCES analytics.dim_site(site_id),
  warehouse_id     TEXT           NOT NULL,
  warehouse_name   TEXT           NOT NULL,
  product_id       TEXT           NOT NULL REFERENCES analytics.dim_product(product_id),
  batch_id         TEXT           NOT NULL,
  batch_qr_code    TEXT           NOT NULL,
  batch_status     TEXT           NOT NULL,
  movement_type    TEXT           NOT NULL,
  qty_delta        NUMERIC(12, 3) NOT NULL,
  balance_after    NUMERIC(12, 3) NOT NULL,
  reference_type   TEXT,
  reference_id     TEXT,
  created_at       TIMESTAMPTZ    NOT NULL,
  loaded_at        TIMESTAMPTZ    NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_fact_inv_mov_date_site
  ON analytics.fact_inventory_movements (date_key, site_id);

-- Snapshot actual de stock por bodega y lote (base para KPI-04 y KPI-08)
CREATE TABLE IF NOT EXISTS analytics.fact_inventory_snapshot (
  warehouse_id       TEXT           NOT NULL,
  batch_id           TEXT           NOT NULL,
  site_id            TEXT           NOT NULL REFERENCES analytics.dim_site(site_id),
  warehouse_name     TEXT           NOT NULL,
  product_id         TEXT           NOT NULL REFERENCES analytics.dim_product(product_id),
  batch_qr_code      TEXT           NOT NULL,
  batch_status       TEXT           NOT NULL,
  unit_cost_usd      NUMERIC(12, 2) NOT NULL,
  qty_on_hand        NUMERIC(12, 3) NOT NULL,
  inventory_value_usd NUMERIC(14, 2) NOT NULL,
  snapshot_at        TIMESTAMPTZ    NOT NULL DEFAULT NOW(),
  PRIMARY KEY (warehouse_id, batch_id)
);

-- Grano: 1 fila por orden de compra (consolida recepciones sin doble conteo)
CREATE TABLE IF NOT EXISTS analytics.fact_procurement_otif (
  purchase_order_id      TEXT PRIMARY KEY,
  po_number              TEXT           NOT NULL,
  date_key               INTEGER        NOT NULL REFERENCES analytics.dim_date(date_key),
  site_id                TEXT           NOT NULL REFERENCES analytics.dim_site(site_id),
  supplier_id            TEXT           NOT NULL,
  supplier_code          TEXT           NOT NULL,
  supplier_name          TEXT           NOT NULL,
  po_status              TEXT           NOT NULL,
  total_amount_usd       NUMERIC(12, 2) NOT NULL,
  expected_date          TIMESTAMPTZ,
  reception_count        INTEGER        NOT NULL DEFAULT 0,
  receptions_otif_count  INTEGER        NOT NULL DEFAULT 0,
  is_po_otif             BOOLEAN,                  -- NULL si aun no tiene recepcion
  approval_hours         DOUBLE PRECISION,         -- solo approval_type = ORDEN_COMPRA
  verification_method    TEXT,                     -- WEB | MOBILE | BIOMETRIC_PHYSICAL
  created_at             TIMESTAMPTZ    NOT NULL,
  loaded_at              TIMESTAMPTZ    NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_fact_proc_date_site
  ON analytics.fact_procurement_otif (date_key, site_id);

-- Grano: 1 fila por oportunidad CRM (soporte KPI-07)
CREATE TABLE IF NOT EXISTS analytics.fact_crm_opportunities (
  opportunity_id      TEXT PRIMARY KEY,
  date_key            INTEGER        NOT NULL REFERENCES analytics.dim_date(date_key),
  site_id             TEXT           NOT NULL REFERENCES analytics.dim_site(site_id),
  customer_id         TEXT           NOT NULL REFERENCES analytics.dim_customer(customer_id),
  stage               TEXT           NOT NULL,
  expected_value_usd  NUMERIC(12, 2) NOT NULL,
  probability_pct     INTEGER        NOT NULL,
  is_closed           BOOLEAN        NOT NULL,
  is_won              BOOLEAN        NOT NULL,
  created_at          TIMESTAMPTZ    NOT NULL,
  updated_at          TIMESTAMPTZ    NOT NULL,
  loaded_at           TIMESTAMPTZ    NOT NULL DEFAULT NOW()
);

-- Grano: 1 fila por evento biometrico minimizado (sin template_hash ni PII)
CREATE TABLE IF NOT EXISTS analytics.fact_biometric_events (
  event_uid            TEXT PRIMARY KEY,           -- message_id o fallback id
  source_table         TEXT        NOT NULL,       -- iot.biometric_events | public.biometric_access_logs
  date_key             INTEGER     NOT NULL REFERENCES analytics.dim_date(date_key),
  site_id              TEXT        NOT NULL REFERENCES analytics.dim_site(site_id),
  warehouse_id         TEXT        NOT NULL,
  device_id            TEXT        NOT NULL,
  event_type           TEXT        NOT NULL,       -- FINGERPRINT_MATCH | FINGERPRINT_DENIED | TAMPER
  mode                 TEXT        NOT NULL,       -- ACCESS | APPROVAL_SIGN
  confidence           INTEGER     NOT NULL,
  consecutive_failures INTEGER     NOT NULL DEFAULT 0,
  replayed             BOOLEAN     NOT NULL DEFAULT FALSE,
  occurred_at          TIMESTAMPTZ NOT NULL,
  loaded_at            TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_fact_bio_date_site
  ON analytics.fact_biometric_events (date_key, site_id);

-- Grano: 1 fila por hora x dispositivo x boveda (resumen IoT clima + puerta/tolva)
CREATE TABLE IF NOT EXISTS analytics.fact_iot_hourly (
  hour_bucket           TIMESTAMPTZ      NOT NULL,
  device_id             TEXT             NOT NULL,
  site_id               TEXT             NOT NULL REFERENCES analytics.dim_site(site_id),
  warehouse_id          TEXT             NOT NULL,
  date_key              INTEGER          NOT NULL REFERENCES analytics.dim_date(date_key),
  climate_samples       INTEGER          NOT NULL DEFAULT 0,
  samples_in_range      INTEGER          NOT NULL DEFAULT 0,
  temp_avg_c            DOUBLE PRECISION,
  temp_max_c            DOUBLE PRECISION,
  temp_min_c            DOUBLE PRECISION,
  humidity_avg_pct      DOUBLE PRECISION,
  humidity_max_pct      DOUBLE PRECISION,
  excursion_count       INTEGER          NOT NULL DEFAULT 0,
  door_open_events      INTEGER          NOT NULL DEFAULT 0,
  door_open_seconds_sum DOUBLE PRECISION NOT NULL DEFAULT 0,
  hopper_avg_pct        DOUBLE PRECISION,
  hopper_min_pct        DOUBLE PRECISION,
  active_alert_count    INTEGER          NOT NULL DEFAULT 0,
  loaded_at             TIMESTAMPTZ      NOT NULL DEFAULT NOW(),
  PRIMARY KEY (hour_bucket, device_id, warehouse_id)
);

CREATE INDEX IF NOT EXISTS idx_fact_iot_hourly_site_date
  ON analytics.fact_iot_hourly (site_id, date_key);

-- ------------------------------------------------------------------------------
-- 3. TABLAS ML PREDICTIVO, DIAGNOSTICO Y CONTROL ETL
-- ------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS analytics.demand_forecast_14d (
  model_version       TEXT             NOT NULL,
  generated_at        TIMESTAMPTZ      NOT NULL DEFAULT NOW(),
  site_id             TEXT             NOT NULL,
  sku                 TEXT             NOT NULL,
  forecast_week_start DATE             NOT NULL,
  horizon_days        INTEGER          NOT NULL,
  predicted_qty       DOUBLE PRECISION NOT NULL,
  naive_baseline_qty  DOUBLE PRECISION NOT NULL,
  lower_bound_qty     DOUBLE PRECISION NOT NULL,
  upper_bound_qty     DOUBLE PRECISION NOT NULL,
  stockout_risk_flag  BOOLEAN          NOT NULL DEFAULT FALSE,
  PRIMARY KEY (model_version, site_id, sku, forecast_week_start)
);

CREATE TABLE IF NOT EXISTS analytics.ml_model_metrics (
  run_id             TEXT PRIMARY KEY,
  model_name         TEXT             NOT NULL,
  model_version      TEXT             NOT NULL,
  target_horizon_days INTEGER         NOT NULL,
  train_rows         INTEGER          NOT NULL,
  test_rows          INTEGER          NOT NULL,
  mae                DOUBLE PRECISION NOT NULL,
  rmse               DOUBLE PRECISION NOT NULL,
  mape_pct           DOUBLE PRECISION NOT NULL,
  naive_mae          DOUBLE PRECISION NOT NULL,
  naive_rmse         DOUBLE PRECISION NOT NULL,
  naive_mape_pct     DOUBLE PRECISION NOT NULL,
  beats_baseline     BOOLEAN          NOT NULL,
  meets_target_15pct BOOLEAN          NOT NULL,
  evaluated_at       TIMESTAMPTZ      NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS analytics.diagnostic_correlations (
  run_id              TEXT PRIMARY KEY,
  site_id             TEXT             NOT NULL,
  warehouse_id        TEXT             NOT NULL,
  sample_size         INTEGER          NOT NULL,
  corr_door_vs_temp   DOUBLE PRECISION,
  corr_door_vs_excursion DOUBLE PRECISION,
  corr_excursion_vs_shrinkage DOUBLE PRECISION,
  computed_at         TIMESTAMPTZ      NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS analytics.etl_runs (
  run_id          TEXT PRIMARY KEY,
  started_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  finished_at     TIMESTAMPTZ,
  status          TEXT        NOT NULL,          -- RUNNING | SUCCESS | FAILED
  iot_tables_seen BOOLEAN     NOT NULL DEFAULT FALSE,
  rows_loaded     JSONB,
  error_message   TEXT
);
