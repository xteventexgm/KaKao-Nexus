# Modelo de datos integrado — esquemas iot y analytics (preliminar)

**Estado:** catálogo conceptual basado en DOC-03 §§4–5, contratos MQTT y `team-automation/ops/docs/PENDIENTES_Y_DEPENDENCIAS.md`. Al corte 29/12/2026 existe bootstrap de esquemas; no está disponible el DDL final de Auto 1/2. No inventar PK/FK, tipos SQL definitivos ni índices implementados.

## Mapa lógico
```mermaid
flowchart LR
  DEV["Dispositivos MQTT"] --> ING["Ingesta / validación"]
  ING --> I["iot: clima / puerta-tolva / biometría / dead letter"]
  ING --> CORE["public: alertas / lotes / compras / auditoría"]
  CORE --> ETL["ETL/ELT objetivo"]
  I --> ETL
  ETL --> A["analytics: dimensiones y hechos"]
  A --> BI["Metabase / pronóstico"]
```

Son relaciones de flujo y correspondencia lógica; no equivalen a restricciones FK físicas. La capa public está en [DER](der-public.md) y [diccionario](diccionario-public.md).

## Esquema IoT
| Tabla objetivo | Grano / información mínima | Campos confirmados por contrato / consumo | DDL final |
|---|---|---|---|
| telemetry_climate | Una lectura de clima por dispositivo/hora de evento | ts, device_id, site_id, warehouse_id, temperature_c, humidity_pct (consulta Core) | pendiente; timestamp zonificado, numérico y texto orientativos |
| telemetry_door_stock | Un evento por dispositivo | message_id, timestamp, device_id, site_id, warehouse_id; estado puerta o porcentaje tolva | pendiente; confirmar columnas reales |
| biometric_events | Un evento biométrico sin plantilla cruda | message_id, timestamp, device_id, site_id, warehouse_id, event_type, mode, confidence, consecutive_failures, approval_id | pendiente; minimizar identificadores; no publicar hash |
| iot_dead_letter | Un rechazo de ingesta | motivo, tiempo, identificador correlacionable, datos mínimos | pendiente; sanitizar payload, sin biometría ni secretos |

Índices previstos (device_id, ts DESC), hypertables y compresión; validar metadatos TimescaleDB, unicidad compatible con partición temporal y consultas EXPLAIN. Dedup Redis por message_id (24 h objetivo); transacciones y replay requieren verificación. Cuando exista DDL, sustituir catálogo conceptual por tipos, nulabilidad, PK, FK, UK e índices reales de cada tabla.

## Esquema analítico objetivo
| Tabla | Grano propuesto a confirmar | Fuentes lógicas |
|---|---|---|
| dim_date | día | calendario / timestamps |
| dim_site | sede | public.sites |
| dim_product | producto/SKU | public.products |
| dim_customer | cliente seudonimizado | public.customers |
| fact_sales | ítem de venta | public.sales_orders y sales_items |
| fact_inventory_movements | movimiento kardex | public.stock_movements |
| fact_procurement_otif | OC/recepción según definición OTIF | public.purchase_orders y receptions |
| fact_biometric_events | evento permitido | iot.biometric_events / public.biometric_access_logs |
| fact_iot_hourly | resumen horario por dispositivo/bóveda | iot.telemetry_climate y puerta/tolva |

Validar claves surrogate o naturales, dimensiones, correspondencias de lote/proveedor/bóveda necesarias para drill-down y grain evitando doble conteo. La definición de campos, medidas, DDL, control de nulos y versiones de ETL requiere aprobación Auto 2. La conexión Metabase debe ser lectura con mínimo privilegio y acceso por rol/sede verificado.

## Rendimiento
En `qa/evidence/backend-explain-analyze.md` Dev 1 reportó planes de índice parcial outbox y CRM por sede/segmento, entre otros. Requerir consulta completa, tamaños de tabla, cardinalidad, versión, fecha y EXPLAIN (ANALYZE, BUFFERS) de SELECT seguro en BD demo. No ejecutar EXPLAIN ANALYZE de operaciones de escritura contra datos compartidos. Para IoT/BI agregar consultas reales por dispositivo/intervalo y filtros de sede/fecha al disponer de DDL.


## Dependencia Auto 2 - 2026-12-29 22:57:17 -05:00

Ops 42d6b92 requiere confirmacion KPI antes de congelar vistas. Se publico [catalogo de reconciliacion Core 159c724](catalogo-kpi.md), diez formulas y metas observadas, denominador, semaforo y decisiones pendientes. Para ETL usar granos definidos arriba como propuesta; precisar fuentes adicionales de inventory_stocks, approval_requests, opportunities y productos/costos para cubrir KPI03/04/06/07/08. No congelar DDL/semantica hasta acordar discrepancias con lider y Auto 2. Mientras no exista iot.telemetry_climate, representar sin datos, no fabricar filas.


## DDL IoT disponible, actualización 2026-12-30 12:43:57 -05:00

Fuente versionada: `team-automation/iot-ingestion-svc/sql/01_init_iot_hypertables.sql` (c6f2361). Tipos/restricciones siguientes corresponden al DDL, no a supuestos del modelo anterior. El restore confirma 4 tablas y 6 filas IoT; no implica inspección runtime de cada índice.

| Tabla | Columnas y tipos exactos | Restricciones e índices DDL |
|---|---|---|
| telemetry_climate | ts TIMESTAMPTZ, device_id/site_id/warehouse_id TEXT, temperature_c/humidity_pct DOUBLE PRECISION, message_id UUID, battery_pct DOUBLE PRECISION nullable, replayed/is_late BOOLEAN DEFAULT FALSE, ingested_at TIMESTAMPTZ DEFAULT NOW() | Hypertable ts; únicos (message_id, ts); índices (device_id, ts DESC), (site_id, ts DESC), (warehouse_id, ts DESC); temperatura -10 a 60, HR 0 a 100 |
| telemetry_door_stock | ts TIMESTAMPTZ, message_id UUID, device_id/site_id/warehouse_id/event_type TEXT, door_open_seconds/hopper_level_pct DOUBLE PRECISION nullable, replayed/is_late BOOLEAN DEFAULT FALSE, ingested_at TIMESTAMPTZ DEFAULT NOW() | Hypertable ts; único (message_id, ts); índices dispositivo/ts y sede/ts; tipo DOOR_OPEN/DOOR_CLOSE/HOPPER_LEVEL; tolva 0 a 100 o NULL |
| biometric_events | ts TIMESTAMPTZ, message_id UUID, device_id/site_id/warehouse_id/event_type/mode TEXT, employee_code/approval_id TEXT nullable, confidence INTEGER, consecutive_failures INTEGER DEFAULT 0, replayed/is_late BOOLEAN DEFAULT FALSE, ingested_at TIMESTAMPTZ DEFAULT NOW() | Hypertable ts; único (message_id, ts); índices dispositivo/ts y sede/ts; tipo FINGERPRINT_MATCH/FINGERPRINT_DENIED/TAMPER; modo ACCESS/APPROVAL_SIGN; confianza 0 a 100 |
| iot_dead_letter | id BIGSERIAL PK, received_at TIMESTAMPTZ DEFAULT NOW(), topic/reason TEXT, device_id TEXT nullable, sanitized_payload JSONB nullable, trace_id TEXT nullable | índice received_at DESC; contenido sanitizado |

Campos no marcados nullable son NOT NULL. Las tres hypertables no declaran PK ni FK inter-esquema; el único compuesto no equivale por sí solo a deduplicación global de message_id. No hay política de compresión declarada en este SQL. No almacenar material biométrico crudo en documentación.

[Restore integrado](../qa/evidence/QA-10-local-restore-dbeb70288d5648fcb3105b71b0d16df7.json): 4 lecturas clima, 2 dead letters, 0 eventos biométricos y 0 puerta/tolva. El esquema analytics existe sin tablas; el modelo estrella anterior sigue siendo objetivo, no implementado en c6f2361. Pendiente evidencia Auto 2 según DOC-04.
