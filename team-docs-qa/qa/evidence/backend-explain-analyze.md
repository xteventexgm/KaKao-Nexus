# Evidencia de Rendimiento SQL — EXPLAIN (ANALYZE, BUFFERS)

> Generado en vivo sobre PostgreSQL 18 + TimescaleDB (\kakao-dev-postgres\).

## 1. Índice Parcial \idx_outbox_events_pending\ (\outbox_events\)

\\\	ext
SET
                                                                     QUERY PLAN                                                                      
-----------------------------------------------------------------------------------------------------------------------------------------------------
 Limit  (cost=0.14..2.36 rows=1 width=104) (actual time=0.038..0.043 rows=14.00 loops=1)
   Buffers: shared hit=2
   ->  Index Scan using idx_outbox_events_pending on outbox_events  (cost=0.14..2.36 rows=1 width=104) (actual time=0.037..0.041 rows=14.00 loops=1)
         Filter: (status = 'PENDING'::"OutboxStatus")
         Index Searches: 1
         Buffers: shared hit=2
 Planning:
   Buffers: shared hit=475
 Planning Time: 6.228 ms
 Execution Time: 0.097 ms
(10 rows)

\\\`n
## 2. Vista CRM por Sede y Segmento (\customers_site_id_segment_idx\)

\\\	ext
SET
                                                                 QUERY PLAN                                                                  
---------------------------------------------------------------------------------------------------------------------------------------------
 Index Scan using customers_site_id_segment_idx on customers  (cost=0.15..2.37 rows=1 width=68) (actual time=0.158..0.159 rows=1.00 loops=1)
   Index Cond: ((site_id = 'SEDE-MCH'::text) AND (segment = 'ORO'::"CustomerSegment"))
   Index Searches: 1
   Buffers: shared hit=2
 Planning:
   Buffers: shared hit=466
 Planning Time: 3.356 ms
 Execution Time: 0.195 ms
(8 rows)

\\\`n
## 3. Consulta de Auditoría por Entidad y Fecha (\udit_logs\)

\\\	ext
SET
                                                                                 QUERY PLAN                                                                                  
-----------------------------------------------------------------------------------------------------------------------------------------------------------------------------
 Limit  (cost=2.37..2.38 rows=1 width=104) (actual time=0.311..0.313 rows=6.00 loops=1)
   Buffers: shared hit=5
   ->  Sort  (cost=2.37..2.38 rows=1 width=104) (actual time=0.310..0.311 rows=6.00 loops=1)
         Sort Key: created_at DESC
         Sort Method: quicksort  Memory: 25kB
         Buffers: shared hit=5
         ->  Index Scan using audit_logs_entity_type_entity_id_created_at_idx on audit_logs  (cost=0.14..2.36 rows=1 width=104) (actual time=0.027..0.031 rows=6.00 loops=1)
               Index Cond: (entity_type = 'sales_orders'::text)
               Index Searches: 1
               Buffers: shared hit=2
 Planning:
   Buffers: shared hit=494
 Planning Time: 3.699 ms
 Execution Time: 0.482 ms
(14 rows)

\\\`n