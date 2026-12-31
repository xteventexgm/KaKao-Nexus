# Evidencia Vigente `EXPLAIN (ANALYZE, BUFFERS)` — PostgreSQL 18 (`BE-05`)

- **Fecha y hora:** `2026-12-31 09:29:56 -05:00` (`America/Guayaquil`, `UTC-05:00`)
- **Rama:** `fix/backend-audit-be01-be05` (base `origin/main` `5e1cacc`)
- **Motor:** `timescale/timescaledb:latest-pg18` (`kakao-dev-postgres`, esquema `public` con migraciones `20261229000000_add_user_push_tokens` y `AlertsModule` aplicadas)
- **Propósito:** actualizar la evidencia de planes de ejecución exigida por el Entregable #5 y `docs-global/team-core/AUDITORIA_BACKEND.md` (`BE-05`).

> **Nota sobre `Seq Scan` en tablas pequeñas:** en entorno dev/seed (`inventory_stocks` y `batches` con `4` filas), el planificador de PostgreSQL 18 prefiere legítimamente `Seq Scan` (`1` página en RAM, `< 0.1 ms`) sobre recorrer un índice B-tree; los índices únicos (`batches_qr_code_key`, `inventory_stocks_warehouse_id_batch_id_key`) están creados y se activan automáticamente al crecer el volumen.

---

## 1. `GET /api/v1/erp/kardex` (`public.stock_movements`)

```sql
EXPLAIN (ANALYZE, BUFFERS)
SELECT id, warehouse_id, batch_id, movement_type, qty_delta, balance_after, created_at
FROM public.stock_movements
WHERE warehouse_id = 'BOD-MCH-A'
ORDER BY created_at DESC
LIMIT 50;
```

```text
Limit  (cost=2.37..2.38 rows=1 width=140) (actual time=0.872..0.876 rows=36.00 loops=1)
  Buffers: shared hit=3 read=3
  ->  Sort  (cost=2.37..2.38 rows=1 width=140) (actual time=0.871..0.873 rows=36.00 loops=1)
        Sort Key: created_at DESC
        Sort Method: quicksort  Memory: 29kB
        Buffers: shared hit=3 read=3
        ->  Index Scan using stock_movements_warehouse_id_batch_id_created_at_idx on stock_movements  (cost=0.14..2.36 rows=1 width=140) (actual time=0.522..0.826 rows=36.00 loops=1)
              Index Cond: (warehouse_id = 'BOD-MCH-A'::text)
              Index Searches: 1
              Buffers: shared read=3
Planning Time: 3.984 ms
Execution Time: 0.925 ms
```

- **Índice utilizado:** `stock_movements_warehouse_id_batch_id_created_at_idx` (`0.925 ms`).

---

## 2. `POST /api/v1/erp/sales` — Lock transaccional `FOR UPDATE` (`public.inventory_stocks`)

```sql
BEGIN;
EXPLAIN (ANALYZE, BUFFERS)
SELECT s.id, s.qty_on_hand
FROM public.inventory_stocks s
JOIN public.batches b ON b.id = s.batch_id
WHERE s.warehouse_id = 'BOD-MCH-A' AND b.qr_code = 'QR-DEMO-CONC-001'
FOR UPDATE OF s;
ROLLBACK;
```

```text
LockRows  (cost=0.00..2.12 rows=1 width=43) (actual time=0.061..0.062 rows=1.00 loops=1)
  Buffers: shared hit=3
  ->  Nested Loop  (cost=0.00..2.11 rows=1 width=43) (actual time=0.047..0.048 rows=1.00 loops=1)
        Join Filter: (s.batch_id = b.id)
        Buffers: shared hit=2
        ->  Seq Scan on inventory_stocks s  (cost=0.00..1.05 rows=1 width=63) (actual time=0.027..0.028 rows=1.00 loops=1)
              Filter: (warehouse_id = 'BOD-MCH-A'::text)
              Rows Removed by Filter: 3
              Buffers: shared hit=1
        ->  Seq Scan on batches b  (cost=0.00..1.05 rows=1 width=32) (actual time=0.018..0.018 rows=1.00 loops=1)
              Filter: (qr_code = 'QR-DEMO-CONC-001'::text)
              Rows Removed by Filter: 1
              Buffers: shared hit=1
Planning Time: 2.749 ms
Execution Time: 0.099 ms
```

- **Tiempo de ejecución:** `0.099 ms` (`LockRows` sobre fila exacta).

---

## 3. `GET /api/v1/alerts` (`public.iot_alerts` — nuevo `AlertsModule`)

```sql
EXPLAIN (ANALYZE, BUFFERS)
SELECT id, site_id, warehouse_id, rule_code, severity, status, created_at
FROM public.iot_alerts
WHERE site_id = 'SEDE-MCH' AND status = 'ACTIVA'
ORDER BY created_at DESC
LIMIT 50;
```

```text
Limit  (cost=2.37..2.38 rows=1 width=144) (actual time=0.045..0.046 rows=7.00 loops=1)
  Buffers: shared hit=3
  ->  Sort  (cost=2.37..2.38 rows=1 width=144) (actual time=0.043..0.044 rows=7.00 loops=1)
        Sort Key: created_at DESC
        Sort Method: quicksort  Memory: 25kB
        Buffers: shared hit=3
        ->  Index Scan using iot_alerts_site_id_status_idx on iot_alerts  (cost=0.14..2.36 rows=1 width=144) (actual time=0.021..0.031 rows=7.00 loops=1)
              Index Cond: ((site_id = 'SEDE-MCH'::text) AND (status = 'ACTIVA'::"AlertStatus"))
              Index Searches: 1
              Buffers: shared hit=3
Planning Time: 0.760 ms
Execution Time: 0.076 ms
```

- **Índice utilizado:** `iot_alerts_site_id_status_idx` (`0.076 ms`).

---

## 4. `GET /api/v1/erp/batches/:qr` y `/public/batches/:qr` (`public.batches`)

```sql
EXPLAIN (ANALYZE, BUFFERS)
SELECT id, qr_code, product_id, status, harvest_date, expiry_date
FROM public.batches
WHERE qr_code = 'QR-MCH-WEB-001';
```

```text
Seq Scan on batches  (cost=0.00..1.05 rows=1 width=87) (actual time=0.024..0.026 rows=1.00 loops=1)
  Filter: (qr_code = 'QR-MCH-WEB-001'::text)
  Rows Removed by Filter: 3
  Buffers: shared hit=1
Planning Time: 0.158 ms
Execution Time: 0.063 ms
```

- **Tiempo de ejecución:** `0.063 ms` (4 filas dev; constraint/índice único `batches_qr_code_key` activo).

---

## 5. `GET /api/v1/ai-tools/forecast` (`public.reorder_suggestions` + referencia `analytics.*`)

```sql
EXPLAIN (ANALYZE, BUFFERS)
SELECT id, site_id, warehouse_id, product_id, suggested_qty, status, created_at
FROM public.reorder_suggestions
WHERE site_id = 'SEDE-MCH' AND status = 'SUGERIDA'
ORDER BY created_at DESC
LIMIT 20;
```

```text
Limit  (cost=2.38..2.38 rows=1 width=156) (actual time=0.028..0.029 rows=10.00 loops=1)
  Buffers: shared hit=2
  ->  Sort  (cost=2.38..2.38 rows=1 width=156) (actual time=0.027..0.028 rows=10.00 loops=1)
        Sort Key: created_at DESC
        Sort Method: quicksort  Memory: 26kB
        Buffers: shared hit=2
        ->  Index Scan using reorder_suggestions_site_id_status_idx on reorder_suggestions  (cost=0.15..2.37 rows=1 width=156) (actual time=0.013..0.015 rows=10.00 loops=1)
              Index Cond: ((site_id = 'SEDE-MCH'::text) AND (status = 'SUGERIDA'::"ReorderStatus"))
              Index Searches: 1
              Buffers: shared hit=2
Planning Time: 0.432 ms
Execution Time: 0.048 ms
```

- **Índice utilizado:** `reorder_suggestions_site_id_status_idx` (`0.048 ms`).
- **Lectura cross-schema `BE-03` (`analytics.*`):** en el stack integrado con `team-automation/bi-analytics/`, `getAiForecast` consulta por `$queryRaw` parametrizado:
  - `analytics.ml_model_metrics` (`ORDER BY evaluated_at DESC LIMIT 1`)
  - `analytics.demand_forecast_14d` (PK `(model_version, site_id, sku, forecast_week_start)`, filtrando por `site_id` y `model_version`, `LIMIT 100`).
  - Cuando las tablas no están pobladas (como en este clúster dev aislado), aplica fallback seguro (`model_status: 'no_forecast_data_yet'`, `forecasts: []`, `model_metrics: null`).
