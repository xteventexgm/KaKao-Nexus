-- ==============================================================================
-- KAKAO NEXUS — Vistas Analiticas de los 10 KPIs y 3 Drill-Downs (Metabase)
--
-- Alineado con DOC-03 §5.1–5.2 y `team-docs-qa/data-model/catalogo-kpi.md`:
--   * Si denominator = 0 -> has_data = FALSE, value = NULL, kpi_status = 'SIN_DATOS'
--     (nunca inventa 98.8 ni 100 ni disfraza ausencia como 0 medido).
--   * Respeta grano correcto (fact_sales por item, fact_procurement_otif por OC).
-- ==============================================================================

CREATE OR REPLACE VIEW analytics.v_kpis_by_site AS
WITH
sales_agg AS (
  SELECT
    site_id,
    COUNT(DISTINCT sales_order_id) FILTER (WHERE is_valid_sale) AS valid_orders,
    COALESCE(SUM(item_revenue_usd) FILTER (WHERE is_valid_sale), 0) AS revenue_usd,
    COALESCE(SUM(item_cost_usd) FILTER (WHERE is_valid_sale), 0) AS cost_usd
  FROM analytics.fact_sales
  GROUP BY site_id
),
stock_agg AS (
  SELECT
    site_id,
    COALESCE(SUM(qty_on_hand), 0) AS total_stock_qty,
    COALESCE(SUM(qty_on_hand) FILTER (WHERE batch_status = 'CUARENTENA_CALIDAD'), 0) AS quarantined_qty,
    COALESCE(SUM(inventory_value_usd), 0) AS inventory_value_usd
  FROM analytics.fact_inventory_snapshot
  GROUP BY site_id
),
shrink_agg AS (
  SELECT
    site_id,
    COALESCE(SUM(ABS(qty_delta)) FILTER (WHERE movement_type = 'AJUSTE_MERMA' AND qty_delta < 0), 0) AS abs_shrink_qty
  FROM analytics.fact_inventory_movements
  GROUP BY site_id
),
proc_agg AS (
  SELECT
    site_id,
    COUNT(*) FILTER (WHERE reception_count > 0) AS po_with_reception,
    COUNT(*) FILTER (WHERE is_po_otif = TRUE) AS po_otif_ok,
    COUNT(*) FILTER (WHERE approval_hours IS NOT NULL) AS po_approvals_decided,
    AVG(approval_hours) FILTER (WHERE approval_hours IS NOT NULL) AS avg_approval_hours
  FROM analytics.fact_procurement_otif
  GROUP BY site_id
),
crm_agg AS (
  SELECT
    site_id,
    COUNT(*) FILTER (WHERE is_closed) AS opps_closed,
    COUNT(*) FILTER (WHERE is_won) AS opps_won
  FROM analytics.fact_crm_opportunities
  GROUP BY site_id
),
iot_agg AS (
  SELECT
    site_id,
    COALESCE(SUM(climate_samples), 0) AS total_samples,
    COALESCE(SUM(samples_in_range), 0) AS in_range_samples
  FROM analytics.fact_iot_hourly
  GROUP BY site_id
),
bio_agg AS (
  SELECT
    site_id,
    COUNT(*) AS total_bio_events,
    COUNT(*) FILTER (WHERE event_type = 'FINGERPRINT_MATCH') AS match_events
  FROM analytics.fact_biometric_events
  GROUP BY site_id
)
SELECT
  ds.site_id,
  'KPI-01' AS kpi_code,
  'Ingresos por Sede' AS kpi_name,
  CASE WHEN COALESCE(sa.valid_orders, 0) > 0 THEN ROUND(sa.revenue_usd, 2) END AS value,
  85000.00 AS target,
  'USD' AS unit,
  (COALESCE(sa.valid_orders, 0) > 0) AS has_data,
  COALESCE(sa.valid_orders, 0)::NUMERIC AS denominator,
  CASE
    WHEN COALESCE(sa.valid_orders, 0) = 0 THEN 'SIN_DATOS'
    WHEN sa.revenue_usd >= 85000 THEN 'VERDE'
    WHEN sa.revenue_usd >= 50000 THEN 'AMBAR'
    ELSE 'ROJO'
  END AS kpi_status,
  'ERP (fact_sales, excluye ANULADA/COMPENSADA)' AS origin
FROM analytics.dim_site ds LEFT JOIN sales_agg sa USING (site_id)

UNION ALL
SELECT
  ds.site_id, 'KPI-02', 'Margen Bruto Promedio',
  CASE WHEN COALESCE(sa.revenue_usd, 0) > 0
       THEN ROUND(((sa.revenue_usd - sa.cost_usd) / sa.revenue_usd) * 100, 2) END,
  38.00, '%', (COALESCE(sa.revenue_usd, 0) > 0), COALESCE(sa.revenue_usd, 0),
  CASE
    WHEN COALESCE(sa.revenue_usd, 0) = 0 THEN 'SIN_DATOS'
    WHEN ((sa.revenue_usd - sa.cost_usd) / sa.revenue_usd) * 100 >= 38 THEN 'VERDE'
    WHEN ((sa.revenue_usd - sa.cost_usd) / sa.revenue_usd) * 100 >= 28 THEN 'AMBAR'
    ELSE 'ROJO'
  END,
  'ERP (fact_sales)'
FROM analytics.dim_site ds LEFT JOIN sales_agg sa USING (site_id)

UNION ALL
SELECT
  ds.site_id, 'KPI-03', 'Exactitud de Inventario (proxy merma)',
  CASE WHEN (COALESCE(st.total_stock_qty, 0) + COALESCE(sh.abs_shrink_qty, 0)) > 0
       THEN ROUND((1 - (COALESCE(sh.abs_shrink_qty, 0) / (COALESCE(st.total_stock_qty, 0) + COALESCE(sh.abs_shrink_qty, 0)))) * 100, 2) END,
  98.00, '%',
  ((COALESCE(st.total_stock_qty, 0) + COALESCE(sh.abs_shrink_qty, 0)) > 0),
  (COALESCE(st.total_stock_qty, 0) + COALESCE(sh.abs_shrink_qty, 0)),
  CASE
    WHEN (COALESCE(st.total_stock_qty, 0) + COALESCE(sh.abs_shrink_qty, 0)) = 0 THEN 'SIN_DATOS'
    WHEN (1 - (COALESCE(sh.abs_shrink_qty, 0) / (COALESCE(st.total_stock_qty, 0) + COALESCE(sh.abs_shrink_qty, 0)))) * 100 >= 98 THEN 'VERDE'
    WHEN (1 - (COALESCE(sh.abs_shrink_qty, 0) / (COALESCE(st.total_stock_qty, 0) + COALESCE(sh.abs_shrink_qty, 0)))) * 100 >= 95 THEN 'AMBAR'
    ELSE 'ROJO'
  END,
  'ERP (proxy AJUSTE_MERMA hasta conteo fisico)'
FROM analytics.dim_site ds
LEFT JOIN stock_agg st USING (site_id)
LEFT JOIN shrink_agg sh USING (site_id)

UNION ALL
SELECT
  ds.site_id, 'KPI-04', 'Tasa de Cuarentena Actual',
  CASE WHEN COALESCE(st.total_stock_qty, 0) > 0
       THEN ROUND((st.quarantined_qty / st.total_stock_qty) * 100, 2) END,
  2.50, '%', (COALESCE(st.total_stock_qty, 0) > 0), COALESCE(st.total_stock_qty, 0),
  CASE
    WHEN COALESCE(st.total_stock_qty, 0) = 0 THEN 'SIN_DATOS'
    WHEN (st.quarantined_qty / st.total_stock_qty) * 100 <= 2.5 THEN 'VERDE'
    WHEN (st.quarantined_qty / st.total_stock_qty) * 100 <= 5.0 THEN 'AMBAR'
    ELSE 'ROJO'
  END,
  'ERP + IoT (fact_inventory_snapshot)'
FROM analytics.dim_site ds LEFT JOIN stock_agg st USING (site_id)

UNION ALL
SELECT
  ds.site_id, 'KPI-05', 'Cumplimiento Proveedores (OTIF por OC)',
  CASE WHEN COALESCE(pa.po_with_reception, 0) > 0
       THEN ROUND((pa.po_otif_ok::NUMERIC / pa.po_with_reception) * 100, 2) END,
  92.00, '%', (COALESCE(pa.po_with_reception, 0) > 0), COALESCE(pa.po_with_reception, 0)::NUMERIC,
  CASE
    WHEN COALESCE(pa.po_with_reception, 0) = 0 THEN 'SIN_DATOS'
    WHEN (pa.po_otif_ok::NUMERIC / pa.po_with_reception) * 100 >= 92 THEN 'VERDE'
    WHEN (pa.po_otif_ok::NUMERIC / pa.po_with_reception) * 100 >= 80 THEN 'AMBAR'
    ELSE 'ROJO'
  END,
  'SCM (fact_procurement_otif, grano OC)'
FROM analytics.dim_site ds LEFT JOIN proc_agg pa USING (site_id)

UNION ALL
SELECT
  ds.site_id, 'KPI-06', 'Tiempo Ciclo Aprobacion OC',
  CASE WHEN COALESCE(pa.po_approvals_decided, 0) > 0
       THEN ROUND(pa.avg_approval_hours::NUMERIC, 2) END,
  4.00, 'h', (COALESCE(pa.po_approvals_decided, 0) > 0), COALESCE(pa.po_approvals_decided, 0)::NUMERIC,
  CASE
    WHEN COALESCE(pa.po_approvals_decided, 0) = 0 THEN 'SIN_DATOS'
    WHEN pa.avg_approval_hours <= 4 THEN 'VERDE'
    WHEN pa.avg_approval_hours <= 12 THEN 'AMBAR'
    ELSE 'ROJO'
  END,
  'Workflow (solo ORDEN_COMPRA)'
FROM analytics.dim_site ds LEFT JOIN proc_agg pa USING (site_id)

UNION ALL
SELECT
  ds.site_id, 'KPI-07', 'Conversion Pipeline CRM',
  CASE WHEN COALESCE(ca.opps_closed, 0) > 0
       THEN ROUND((ca.opps_won::NUMERIC / ca.opps_closed) * 100, 2) END,
  28.00, '%', (COALESCE(ca.opps_closed, 0) > 0), COALESCE(ca.opps_closed, 0)::NUMERIC,
  CASE
    WHEN COALESCE(ca.opps_closed, 0) = 0 THEN 'SIN_DATOS'
    WHEN (ca.opps_won::NUMERIC / ca.opps_closed) * 100 >= 28 THEN 'VERDE'
    WHEN (ca.opps_won::NUMERIC / ca.opps_closed) * 100 >= 18 THEN 'AMBAR'
    ELSE 'ROJO'
  END,
  'CRM (fact_crm_opportunities)'
FROM analytics.dim_site ds LEFT JOIN crm_agg ca USING (site_id)

UNION ALL
SELECT
  ds.site_id, 'KPI-08', 'Rotacion de Inventario (valorado)',
  CASE WHEN COALESCE(st.inventory_value_usd, 0) > 0
       THEN ROUND(COALESCE(sa.cost_usd, 0) / st.inventory_value_usd, 2) END,
  4.00, 'x', (COALESCE(st.inventory_value_usd, 0) > 0), COALESCE(st.inventory_value_usd, 0),
  CASE
    WHEN COALESCE(st.inventory_value_usd, 0) = 0 THEN 'SIN_DATOS'
    WHEN (COALESCE(sa.cost_usd, 0) / st.inventory_value_usd) >= 4 THEN 'VERDE'
    WHEN (COALESCE(sa.cost_usd, 0) / st.inventory_value_usd) >= 2 THEN 'AMBAR'
    ELSE 'ROJO'
  END,
  'ERP (costo ventas / valor inventario actual)'
FROM analytics.dim_site ds
LEFT JOIN sales_agg sa USING (site_id)
LEFT JOIN stock_agg st USING (site_id)

UNION ALL
SELECT
  ds.site_id, 'KPI-09', 'Integridad Climatica (IoT)',
  CASE WHEN COALESCE(ia.total_samples, 0) > 0
       THEN ROUND((ia.in_range_samples::NUMERIC / ia.total_samples) * 100, 2) END,
  98.50, '%', (COALESCE(ia.total_samples, 0) > 0), COALESCE(ia.total_samples, 0)::NUMERIC,
  CASE
    WHEN COALESCE(ia.total_samples, 0) = 0 THEN 'SIN_DATOS'
    WHEN (ia.in_range_samples::NUMERIC / ia.total_samples) * 100 >= 98.5 THEN 'VERDE'
    WHEN (ia.in_range_samples::NUMERIC / ia.total_samples) * 100 >= 95 THEN 'AMBAR'
    ELSE 'ROJO'
  END,
  'IoT TimescaleDB (fact_iot_hourly vs umbrales bodega)'
FROM analytics.dim_site ds LEFT JOIN iot_agg ia USING (site_id)

UNION ALL
SELECT
  ds.site_id, 'KPI-10', 'Cumplimiento Biometrico (IoT)',
  CASE WHEN COALESCE(ba.total_bio_events, 0) > 0
       THEN ROUND((ba.match_events::NUMERIC / ba.total_bio_events) * 100, 2) END,
  95.00, '%', (COALESCE(ba.total_bio_events, 0) > 0), COALESCE(ba.total_bio_events, 0)::NUMERIC,
  CASE
    WHEN COALESCE(ba.total_bio_events, 0) = 0 THEN 'SIN_DATOS'
    WHEN (ba.match_events::NUMERIC / ba.total_bio_events) * 100 >= 95 THEN 'VERDE'
    WHEN (ba.match_events::NUMERIC / ba.total_bio_events) * 100 >= 85 THEN 'AMBAR'
    ELSE 'ROJO'
  END,
  'IoT bio-01 (fact_biometric_events)'
FROM analytics.dim_site ds LEFT JOIN bio_agg ba USING (site_id);

-- ------------------------------------------------------------------------------
-- DRILL-DOWN 1 (Comercial): Sede -> Categoria / Cliente -> Lote vendido
-- ------------------------------------------------------------------------------
CREATE OR REPLACE VIEW analytics.v_drilldown_commercial AS
SELECT
  d.full_date,
  d.year_num,
  d.month_num,
  s.site_id,
  s.site_name,
  p.category,
  p.sku,
  p.product_name,
  c.customer_code,
  c.customer_type,
  c.segment,
  fs.batch_qr_code,
  fs.order_number,
  fs.order_status,
  fs.qty,
  fs.item_revenue_usd,
  fs.item_cost_usd,
  fs.item_margin_usd
FROM analytics.fact_sales fs
JOIN analytics.dim_date d ON d.date_key = fs.date_key
JOIN analytics.dim_site s ON s.site_id = fs.site_id
JOIN analytics.dim_product p ON p.product_id = fs.product_id
JOIN analytics.dim_customer c ON c.customer_id = fs.customer_id
WHERE fs.is_valid_sale = TRUE;

-- ------------------------------------------------------------------------------
-- DRILL-DOWN 2 (Calidad + Diagnostica IoT): Cuarentena / Merma -> Boveda -> Clima/Puerta
-- ------------------------------------------------------------------------------
CREATE OR REPLACE VIEW analytics.v_drilldown_quality_iot AS
SELECT
  snap.site_id,
  s.site_name,
  snap.warehouse_id,
  snap.warehouse_name,
  p.sku,
  p.category,
  snap.batch_qr_code,
  snap.batch_status,
  snap.qty_on_hand,
  snap.inventory_value_usd,
  COALESCE(iot.climate_samples, 0) AS climate_samples,
  COALESCE(iot.excursion_count, 0) AS excursion_count,
  ROUND(COALESCE(iot.temp_max_c, 0)::NUMERIC, 2) AS max_temp_c,
  ROUND(COALESCE(iot.humidity_max_pct, 0)::NUMERIC, 2) AS max_humidity_pct,
  COALESCE(iot.door_open_events, 0) AS door_open_events,
  ROUND(COALESCE(iot.door_open_seconds_sum, 0)::NUMERIC, 1) AS total_door_open_seconds,
  COALESCE(iot.active_alert_count, 0) AS alert_count
FROM analytics.fact_inventory_snapshot snap
JOIN analytics.dim_site s ON s.site_id = snap.site_id
JOIN analytics.dim_product p ON p.product_id = snap.product_id
LEFT JOIN (
  SELECT
    site_id,
    warehouse_id,
    SUM(climate_samples) AS climate_samples,
    SUM(excursion_count) AS excursion_count,
    MAX(temp_max_c) AS temp_max_c,
    MAX(humidity_max_pct) AS humidity_max_pct,
    SUM(door_open_events) AS door_open_events,
    SUM(door_open_seconds_sum) AS door_open_seconds_sum,
    SUM(active_alert_count) AS active_alert_count
  FROM analytics.fact_iot_hourly
  GROUP BY site_id, warehouse_id
) iot ON iot.site_id = snap.site_id AND iot.warehouse_id = snap.warehouse_id;

-- ------------------------------------------------------------------------------
-- DRILL-DOWN 3 (Abastecimiento): OTIF -> Proveedor -> OC -> Aprobacion (Bio vs Web)
-- ------------------------------------------------------------------------------
CREATE OR REPLACE VIEW analytics.v_drilldown_procurement_otif AS
SELECT
  d.full_date,
  s.site_id,
  s.site_name,
  fp.supplier_code,
  fp.supplier_name,
  fp.po_number,
  fp.po_status,
  fp.total_amount_usd,
  fp.reception_count,
  fp.receptions_otif_count,
  fp.is_po_otif,
  ROUND(fp.approval_hours::NUMERIC, 2) AS approval_hours,
  COALESCE(fp.verification_method, 'SIN_APROBACION') AS verification_method
FROM analytics.fact_procurement_otif fp
JOIN analytics.dim_date d ON d.date_key = fp.date_key
JOIN analytics.dim_site s ON s.site_id = fp.site_id;
