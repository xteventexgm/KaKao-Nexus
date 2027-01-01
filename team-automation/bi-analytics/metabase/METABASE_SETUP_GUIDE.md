# Guía de Configuración — Metabase OSS (`http://localhost:3001`)

> **Aislamiento y mínimo privilegio:** conectar Metabase únicamente con el rol **`kakao_bi_ro`** (solo `SELECT` sobre `analytics.*`, cero acceso a `public.*` con PII o hashes biométricos ni a `iot.*` crudo).

## 1. Crear el rol de solo lectura en PostgreSQL

```bash
psql "$DATABASE_URL" -v bi_ro_password="$BI_RO_PASSWORD" -f team-automation/bi-analytics/sql/04_readonly_metabase_role.sql
```

## 2. Registrar la base de datos en Metabase (`:3001`)
1. Abrir `http://localhost:3001` → **Settings → Admin → Databases → Add database**.
2. Configurar:
   - **Database type:** PostgreSQL
   - **Host:** `postgres-timescale` *(red Docker `kakao-nexus-net`)* o `localhost` *(si corre fuera de Docker)*
   - **Port:** `5432`
   - **Database name:** `kakao_nexus`
   - **Username:** `kakao_bi_ro`
   - **Password:** valor de `$BI_RO_PASSWORD` (no versionar)
   - **Schemas:** solo `analytics`

## 3. Tarjetas de los 10 KPIs Gerenciales
Consulta base (con filtro opcional por `{{site_id}}`):

```sql
SELECT
  site_id,
  kpi_code,
  kpi_name,
  CASE WHEN has_data THEN value::TEXT || ' ' || unit ELSE 'Sin datos' END AS valor_mostrado,
  target,
  unit,
  denominator,
  has_data,
  kpi_status,
  origin
FROM analytics.v_kpis_by_site
WHERE site_id = {{site_id}}
ORDER BY kpi_code;
```

> **Regla de honestidad BI (`catalogo-kpi.md` / `H-02`):** cuando `has_data = FALSE`, mostrar **`Sin datos`** (nunca `0` medido ni `100 %`).

## 4. Los 3 Drill-Downs Obligatorios (DOC-03 §5.1)

### Drill-down 1 — Comercial (`Sede → Categoría / Cliente → Lote`)
```sql
SELECT
  site_name,
  category,
  customer_code,
  segment,
  sku,
  batch_qr_code,
  SUM(qty) AS qty_total,
  SUM(item_revenue_usd) AS revenue_usd,
  SUM(item_margin_usd) AS margin_usd
FROM analytics.v_drilldown_commercial
WHERE ({{site_id}} IS NULL OR site_id = {{site_id}})
GROUP BY 1, 2, 3, 4, 5, 6
ORDER BY revenue_usd DESC;
```

### Drill-down 2 — Calidad + Diagnóstica IoT (`Cuarentena → Bóveda → Excursión/Puerta`)
```sql
SELECT
  site_name,
  warehouse_name,
  batch_qr_code,
  batch_status,
  qty_on_hand,
  inventory_value_usd,
  excursion_count,
  max_temp_c,
  max_humidity_pct,
  door_open_events,
  total_door_open_seconds,
  alert_count
FROM analytics.v_drilldown_quality_iot
ORDER BY excursion_count DESC, inventory_value_usd DESC;
```

### Drill-down 3 — Abastecimiento (`OTIF → Proveedor → OC → Firma Bio vs Web`)
```sql
SELECT
  site_name,
  supplier_name,
  po_number,
  po_status,
  total_amount_usd,
  is_po_otif,
  approval_hours,
  verification_method
FROM analytics.v_drilldown_procurement_otif
ORDER BY full_date DESC;
```

### Panel Predictivo (14 días — MAE / RMSE / MAPE)
```sql
SELECT site_id, sku, forecast_week_start, predicted_qty, naive_baseline_qty,
       lower_bound_qty, upper_bound_qty, stockout_risk_flag
FROM analytics.demand_forecast_14d
ORDER BY forecast_week_start, site_id, sku;

SELECT model_name, model_version, mae, rmse, mape_pct,
       naive_mae, naive_rmse, naive_mape_pct, beats_baseline, meets_target_15pct
FROM analytics.ml_model_metrics
ORDER BY evaluated_at DESC
LIMIT 1;
```

## 5. Integración con Portal Web (`team-core/web`)
Dashboard publicado y verificado visualmente el **30 de diciembre de 2026** (`v0.66.3.5`, `id=2`, `10/10` tarjetas verificadas con `kakao_bi_ro` sobre `analytics.*`, `HTTP 200`, capturas en `metabase/screenshots/`). Compartir con Equipo 1 (Web) mediante:

```env
# Local
NEXT_PUBLIC_METABASE_EMBED_URL=http://localhost:3001/public/dashboard/284bfc69-d522-456b-8fb3-7c17377d69ec
# Cloud HTTPS (Oracle Cloud + Caddy /bi, TLS=0)
NEXT_PUBLIC_METABASE_EMBED_URL=https://kakao-nexus.duckdns.org/bi/public/dashboard/ebb3577f-5003-410e-b2c7-dc43bc26ba77
```
