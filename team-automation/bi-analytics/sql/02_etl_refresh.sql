-- ==============================================================================
-- KAKAO NEXUS — Carga ELT Idempotente (`public.*` + `iot.*` -> `analytics.*`)
--
-- Regla de aislamiento:
--   * SOLO SELECT sobre `public.*` e `iot.*`.
--   * Escritura EXCLUSIVA dentro del esquema `analytics.*`.
--   * Si `iot.telemetry_climate` o `iot.telemetry_door_stock` no existen aun,
--     el bloque DO $$ lo detecta de forma segura sin abortar la carga BI.
-- ==============================================================================

BEGIN;

-- 1. Calendario dim_date (2025-01-01 .. 2027-12-31)
INSERT INTO analytics.dim_date (
  date_key, full_date, year_num, quarter_num, month_num, month_name,
  iso_week, day_of_month, day_of_week, is_weekend
)
SELECT
  TO_CHAR(d, 'YYYYMMDD')::INTEGER AS date_key,
  d::DATE                         AS full_date,
  EXTRACT(YEAR FROM d)::INTEGER   AS year_num,
  EXTRACT(QUARTER FROM d)::INTEGER AS quarter_num,
  EXTRACT(MONTH FROM d)::INTEGER  AS month_num,
  TO_CHAR(d, 'TMMonth')           AS month_name,
  EXTRACT(WEEK FROM d)::INTEGER   AS iso_week,
  EXTRACT(DAY FROM d)::INTEGER    AS day_of_month,
  EXTRACT(ISODOW FROM d)::INTEGER AS day_of_week,
  EXTRACT(ISODOW FROM d) IN (6, 7) AS is_weekend
FROM generate_series('2025-01-01'::DATE, '2027-12-31'::DATE, '1 day'::INTERVAL) AS gs(d)
ON CONFLICT (date_key) DO NOTHING;

-- 2. Dimensiones desde public.*
INSERT INTO analytics.dim_site (site_id, site_name, city, role_desc, is_active, loaded_at)
SELECT id, name, city, role_desc, is_active, NOW()
FROM public.sites
ON CONFLICT (site_id) DO UPDATE SET
  site_name = EXCLUDED.site_name,
  city      = EXCLUDED.city,
  role_desc = EXCLUDED.role_desc,
  is_active = EXCLUDED.is_active,
  loaded_at = NOW();

INSERT INTO analytics.dim_product (
  product_id, sku, product_name, category, unit, unit_cost_usd, unit_price_usd, min_stock_qty, is_active, loaded_at
)
SELECT id, sku, name, category, unit, unit_cost_usd, unit_price_usd, min_stock_qty, is_active, NOW()
FROM public.products
ON CONFLICT (product_id) DO UPDATE SET
  sku            = EXCLUDED.sku,
  product_name   = EXCLUDED.product_name,
  category       = EXCLUDED.category,
  unit           = EXCLUDED.unit,
  unit_cost_usd  = EXCLUDED.unit_cost_usd,
  unit_price_usd = EXCLUDED.unit_price_usd,
  min_stock_qty  = EXCLUDED.min_stock_qty,
  is_active      = EXCLUDED.is_active,
  loaded_at      = NOW();

-- Seudonimizado: omite name, tax_id, email y phone
INSERT INTO analytics.dim_customer (
  customer_id, customer_code, site_id, customer_type, segment, is_active, last_order_at, loaded_at
)
SELECT id, code, site_id, customer_type::TEXT, segment::TEXT, is_active, last_order_at, NOW()
FROM public.customers
ON CONFLICT (customer_id) DO UPDATE SET
  customer_code = EXCLUDED.customer_code,
  site_id       = EXCLUDED.site_id,
  customer_type = EXCLUDED.customer_type,
  segment       = EXCLUDED.segment,
  is_active     = EXCLUDED.is_active,
  last_order_at = EXCLUDED.last_order_at,
  loaded_at     = NOW();

-- 3. fact_sales (grano: 1 fila por sales_item)
INSERT INTO analytics.fact_sales (
  sales_item_id, sales_order_id, order_number, date_key, site_id, customer_id, product_id,
  batch_id, batch_qr_code, order_status, invoice_status, is_valid_sale, is_invoiced,
  qty, unit_price_usd, unit_cost_usd, item_revenue_usd, item_cost_usd, item_margin_usd,
  order_created_at, loaded_at
)
SELECT
  si.id,
  so.id,
  so.order_number,
  TO_CHAR((so.created_at AT TIME ZONE 'America/Guayaquil')::DATE, 'YYYYMMDD')::INTEGER,
  so.site_id,
  so.customer_id,
  si.product_id,
  si.batch_id,
  b.qr_code,
  so.status::TEXT,
  inv.status,
  (so.status::TEXT NOT IN ('ANULADA', 'COMPENSADA')),
  (so.status::TEXT = 'FACTURADA' OR inv.status = 'EMITIDA'),
  si.qty,
  si.unit_price,
  si.unit_cost,
  si.subtotal,
  ROUND((si.qty * si.unit_cost)::NUMERIC, 2),
  ROUND((si.subtotal - (si.qty * si.unit_cost))::NUMERIC, 2),
  so.created_at,
  NOW()
FROM public.sales_items si
JOIN public.sales_orders so ON so.id = si.sales_order_id
JOIN public.batches b ON b.id = si.batch_id
LEFT JOIN public.invoices inv ON inv.sales_order_id = so.id
ON CONFLICT (sales_item_id) DO UPDATE SET
  order_status   = EXCLUDED.order_status,
  invoice_status = EXCLUDED.invoice_status,
  is_valid_sale  = EXCLUDED.is_valid_sale,
  is_invoiced    = EXCLUDED.is_invoiced,
  loaded_at      = NOW();

-- 4. fact_inventory_movements (grano: 1 fila por movimiento kardex)
INSERT INTO analytics.fact_inventory_movements (
  movement_id, date_key, site_id, warehouse_id, warehouse_name, product_id,
  batch_id, batch_qr_code, batch_status, movement_type, qty_delta, balance_after,
  reference_type, reference_id, created_at, loaded_at
)
SELECT
  sm.id,
  TO_CHAR((sm.created_at AT TIME ZONE 'America/Guayaquil')::DATE, 'YYYYMMDD')::INTEGER,
  w.site_id,
  sm.warehouse_id,
  w.name,
  b.product_id,
  sm.batch_id,
  b.qr_code,
  b.status::TEXT,
  sm.movement_type::TEXT,
  sm.qty_delta,
  sm.balance_after,
  sm.reference_type,
  sm.reference_id,
  sm.created_at,
  NOW()
FROM public.stock_movements sm
JOIN public.warehouses w ON w.id = sm.warehouse_id
JOIN public.batches b ON b.id = sm.batch_id
ON CONFLICT (movement_id) DO UPDATE SET
  batch_status = EXCLUDED.batch_status,
  loaded_at    = NOW();

-- 5. fact_inventory_snapshot (reemplazo completo atomico dentro de la transaccion)
DELETE FROM analytics.fact_inventory_snapshot;
INSERT INTO analytics.fact_inventory_snapshot (
  warehouse_id, batch_id, site_id, warehouse_name, product_id, batch_qr_code,
  batch_status, unit_cost_usd, qty_on_hand, inventory_value_usd, snapshot_at
)
SELECT
  ist.warehouse_id,
  ist.batch_id,
  w.site_id,
  w.name,
  b.product_id,
  b.qr_code,
  b.status::TEXT,
  p.unit_cost_usd,
  ist.qty_on_hand,
  ROUND((ist.qty_on_hand * p.unit_cost_usd)::NUMERIC, 2),
  NOW()
FROM public.inventory_stocks ist
JOIN public.warehouses w ON w.id = ist.warehouse_id
JOIN public.batches b ON b.id = ist.batch_id
JOIN public.products p ON p.id = b.product_id;

-- 6. fact_procurement_otif (grano: 1 fila por OC, consolida recepciones parciales)
INSERT INTO analytics.fact_procurement_otif (
  purchase_order_id, po_number, date_key, site_id, supplier_id, supplier_code, supplier_name,
  po_status, total_amount_usd, expected_date, reception_count, receptions_otif_count,
  is_po_otif, approval_hours, verification_method, created_at, loaded_at
)
SELECT
  po.id,
  po.po_number,
  TO_CHAR((po.created_at AT TIME ZONE 'America/Guayaquil')::DATE, 'YYYYMMDD')::INTEGER,
  po.site_id,
  po.supplier_id,
  sup.code,
  sup.name,
  po.status::TEXT,
  po.total_amount,
  po.expected_date,
  COALESCE(rec.reception_count, 0),
  COALESCE(rec.receptions_otif_count, 0),
  CASE WHEN COALESCE(rec.reception_count, 0) = 0 THEN NULL ELSE rec.po_otif END,
  apr.approval_hours,
  apr.verification_method,
  po.created_at,
  NOW()
FROM public.purchase_orders po
JOIN public.suppliers sup ON sup.id = po.supplier_id
LEFT JOIN (
  SELECT
    purchase_order_id,
    COUNT(*)::INTEGER AS reception_count,
    COUNT(*) FILTER (WHERE is_complete AND is_on_time)::INTEGER AS receptions_otif_count,
    BOOL_AND(is_complete AND is_on_time) AS po_otif
  FROM public.receptions
  GROUP BY purchase_order_id
) rec ON rec.purchase_order_id = po.id
LEFT JOIN LATERAL (
  SELECT
    EXTRACT(EPOCH FROM (ar.decided_at - ar.created_at)) / 3600.0 AS approval_hours,
    ar.verification_method::TEXT AS verification_method
  FROM public.approval_requests ar
  WHERE ar.approval_type = 'ORDEN_COMPRA'
    AND ar.entity_id = po.id
    AND ar.decided_at IS NOT NULL
  ORDER BY ar.decided_at DESC
  LIMIT 1
) apr ON TRUE
ON CONFLICT (purchase_order_id) DO UPDATE SET
  po_status             = EXCLUDED.po_status,
  reception_count       = EXCLUDED.reception_count,
  receptions_otif_count = EXCLUDED.receptions_otif_count,
  is_po_otif            = EXCLUDED.is_po_otif,
  approval_hours        = EXCLUDED.approval_hours,
  verification_method   = EXCLUDED.verification_method,
  loaded_at             = NOW();

-- 7. fact_crm_opportunities
INSERT INTO analytics.fact_crm_opportunities (
  opportunity_id, date_key, site_id, customer_id, stage, expected_value_usd,
  probability_pct, is_closed, is_won, created_at, updated_at, loaded_at
)
SELECT
  o.id,
  TO_CHAR((o.created_at AT TIME ZONE 'America/Guayaquil')::DATE, 'YYYYMMDD')::INTEGER,
  c.site_id,
  o.customer_id,
  o.stage::TEXT,
  o.expected_value_usd,
  o.probability_pct,
  (o.stage::TEXT IN ('GANADA', 'PERDIDA')),
  (o.stage::TEXT = 'GANADA'),
  o.created_at,
  o.updated_at,
  NOW()
FROM public.opportunities o
JOIN public.customers c ON c.id = o.customer_id
ON CONFLICT (opportunity_id) DO UPDATE SET
  stage              = EXCLUDED.stage,
  expected_value_usd = EXCLUDED.expected_value_usd,
  probability_pct    = EXCLUDED.probability_pct,
  is_closed          = EXCLUDED.is_closed,
  is_won             = EXCLUDED.is_won,
  updated_at         = EXCLUDED.updated_at,
  loaded_at          = NOW();

-- 8. fact_biometric_events (minimizado: sin template_hash ni employee_code)
INSERT INTO analytics.fact_biometric_events (
  event_uid, source_table, date_key, site_id, warehouse_id, device_id,
  event_type, mode, confidence, consecutive_failures, replayed, occurred_at, loaded_at
)
SELECT
  bl.message_id,
  'public.biometric_access_logs',
  TO_CHAR((bl.occurred_at AT TIME ZONE 'America/Guayaquil')::DATE, 'YYYYMMDD')::INTEGER,
  w.site_id,
  bl.warehouse_id,
  bl.device_id,
  bl.event_type::TEXT,
  bl.mode::TEXT,
  bl.confidence,
  bl.consecutive_failures,
  bl.replayed,
  bl.occurred_at,
  NOW()
FROM public.biometric_access_logs bl
JOIN public.warehouses w ON w.id = bl.warehouse_id
ON CONFLICT (event_uid) DO NOTHING;

-- 9. Integracion condicional con esquema iot.* (Auto 1)
DO $$
BEGIN
  IF to_regclass('iot.biometric_events') IS NOT NULL THEN
    INSERT INTO analytics.fact_biometric_events (
      event_uid, source_table, date_key, site_id, warehouse_id, device_id,
      event_type, mode, confidence, consecutive_failures, replayed, occurred_at, loaded_at
    )
    SELECT
      be.message_id::TEXT,
      'iot.biometric_events',
      TO_CHAR((be.ts AT TIME ZONE 'America/Guayaquil')::DATE, 'YYYYMMDD')::INTEGER,
      be.site_id,
      be.warehouse_id,
      be.device_id,
      be.event_type,
      be.mode,
      be.confidence,
      be.consecutive_failures,
      be.replayed,
      be.ts,
      NOW()
    FROM iot.biometric_events be
    WHERE EXISTS (SELECT 1 FROM analytics.dim_site ds WHERE ds.site_id = be.site_id)
    ON CONFLICT (event_uid) DO NOTHING;
  END IF;

  IF to_regclass('iot.telemetry_climate') IS NOT NULL THEN
    INSERT INTO analytics.fact_iot_hourly (
      hour_bucket, device_id, site_id, warehouse_id, date_key,
      climate_samples, samples_in_range, temp_avg_c, temp_max_c, temp_min_c,
      humidity_avg_pct, humidity_max_pct, excursion_count, active_alert_count, loaded_at
    )
    SELECT
      date_trunc('hour', tc.ts) AS hour_bucket,
      tc.device_id,
      tc.site_id,
      tc.warehouse_id,
      TO_CHAR((date_trunc('hour', tc.ts) AT TIME ZONE 'America/Guayaquil')::DATE, 'YYYYMMDD')::INTEGER AS date_key,
      COUNT(*)::INTEGER AS climate_samples,
      COUNT(*) FILTER (
        WHERE tc.temperature_c BETWEEN w.temp_min_c AND w.temp_max_c
          AND tc.humidity_pct BETWEEN w.humidity_min_pct AND w.humidity_max_pct
      )::INTEGER AS samples_in_range,
      AVG(tc.temperature_c) AS temp_avg_c,
      MAX(tc.temperature_c) AS temp_max_c,
      MIN(tc.temperature_c) AS temp_min_c,
      AVG(tc.humidity_pct) AS humidity_avg_pct,
      MAX(tc.humidity_pct) AS humidity_max_pct,
      COUNT(*) FILTER (
        WHERE tc.temperature_c > w.temp_max_c OR tc.humidity_pct > w.humidity_max_pct
      )::INTEGER AS excursion_count,
      COALESCE(al.alert_cnt, 0)::INTEGER AS active_alert_count,
      NOW()
    FROM iot.telemetry_climate tc
    JOIN public.warehouses w ON w.id = tc.warehouse_id
    LEFT JOIN (
      SELECT
        date_trunc('hour', created_at) AS hour_bucket,
        warehouse_id,
        device_id,
        COUNT(*)::INTEGER AS alert_cnt
      FROM public.iot_alerts
      WHERE warehouse_id IS NOT NULL AND device_id IS NOT NULL
      GROUP BY 1, 2, 3
    ) al ON al.hour_bucket = date_trunc('hour', tc.ts)
        AND al.warehouse_id = tc.warehouse_id
        AND al.device_id = tc.device_id
    WHERE EXISTS (SELECT 1 FROM analytics.dim_site ds WHERE ds.site_id = tc.site_id)
    GROUP BY 1, 2, 3, 4, 5, al.alert_cnt
    ON CONFLICT (hour_bucket, device_id, warehouse_id) DO UPDATE SET
      climate_samples    = EXCLUDED.climate_samples,
      samples_in_range   = EXCLUDED.samples_in_range,
      temp_avg_c         = EXCLUDED.temp_avg_c,
      temp_max_c         = EXCLUDED.temp_max_c,
      temp_min_c         = EXCLUDED.temp_min_c,
      humidity_avg_pct   = EXCLUDED.humidity_avg_pct,
      humidity_max_pct   = EXCLUDED.humidity_max_pct,
      excursion_count    = EXCLUDED.excursion_count,
      active_alert_count = EXCLUDED.active_alert_count,
      loaded_at          = NOW();
  END IF;

  IF to_regclass('iot.telemetry_door_stock') IS NOT NULL THEN
    INSERT INTO analytics.fact_iot_hourly (
      hour_bucket, device_id, site_id, warehouse_id, date_key,
      door_open_events, door_open_seconds_sum, hopper_avg_pct, hopper_min_pct, loaded_at
    )
    SELECT
      date_trunc('hour', tds.ts) AS hour_bucket,
      tds.device_id,
      tds.site_id,
      tds.warehouse_id,
      TO_CHAR((date_trunc('hour', tds.ts) AT TIME ZONE 'America/Guayaquil')::DATE, 'YYYYMMDD')::INTEGER AS date_key,
      COUNT(*) FILTER (WHERE tds.event_type = 'DOOR_OPEN')::INTEGER AS door_open_events,
      COALESCE(SUM(tds.door_open_seconds), 0) AS door_open_seconds_sum,
      AVG(tds.hopper_level_pct) AS hopper_avg_pct,
      MIN(tds.hopper_level_pct) AS hopper_min_pct,
      NOW()
    FROM iot.telemetry_door_stock tds
    WHERE EXISTS (SELECT 1 FROM analytics.dim_site ds WHERE ds.site_id = tds.site_id)
    GROUP BY 1, 2, 3, 4, 5
    ON CONFLICT (hour_bucket, device_id, warehouse_id) DO UPDATE SET
      door_open_events      = EXCLUDED.door_open_events,
      door_open_seconds_sum = EXCLUDED.door_open_seconds_sum,
      hopper_avg_pct        = EXCLUDED.hopper_avg_pct,
      hopper_min_pct        = EXCLUDED.hopper_min_pct,
      loaded_at             = NOW();
  END IF;
END $$;

COMMIT;
