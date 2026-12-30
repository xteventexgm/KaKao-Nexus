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
