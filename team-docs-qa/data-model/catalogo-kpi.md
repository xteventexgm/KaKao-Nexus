# Catálogo de indicadores y revisión de definiciones

**Baseline d2111b42, 29/12/2026.** Fuente de valores/metas: `team-core/backend/src/modules/iot-bridge/dashboard.service.ts` y DOC-03/04. Los cálculos descritos son los observados en código, no resultados certificados.

| ID | Indicador | Meta | Cálculo actual Core | Fuente / revisión requerida |
|---|---|---:|---|---|
| 01 | Ingresos por sede | ≥85000 USD | suma totalAmount ventas no anuladas | sales_orders; DOC-03: ventas facturadas no anuladas por mes/sede; código no filtra explícitamente facturadas ni mes |
| 02 | Margen bruto | ≥38% | (ingresos − costos)/ingresos ×100; 0 sin ingreso | sales_orders; confirmar período |
| 03 | Exactitud inventario | ≥98% | constante 98.8 (no medido) | DOC-03: (1 − abs(físico − lógico) / total) ×100; requiere conteos y denominador acordado |
| 04 | Merma/cuarentena | ≤2.5% | stock cuarentena / stock total ×100; 0 sin stock | inventory_stocks, batches; distinguir merma de cuarentena real |
| 05 | OTIF | ≥92% | recepciones completas y puntuales / recepciones ×100; default 100 | receptions; DOC-03: OC completas y a tiempo / total OC; código cuenta recepciones. Definir período y n=0 |
| 06 | Ciclo aprobación | ≤4 h | promedio horas createdAt a decidedAt; 0 sin decisiones | approval_requests; definir universo OC y decisiones |
| 07 | Conversión CRM | ≥28% | ganadas / (ganadas + perdidas) ×100 | opportunities; definir período |
| 08 | Rotación | ≥4x | costo de ventas / cantidad stock actual | DOC-03: costo de ventas / inventario promedio, meta 4x/año; acordar valoración y período |
| 09 | Integridad climática | ≥98.5% | lecturas T 16–22 y HR 50–65 / total ×100; default 100 ante error/vacío | iot.telemetry_climate; distinguir sin datos y umbral configurado |
| 10 | Cumplimiento biométrico | ≥95% | FINGERPRINT_MATCH / total eventos ×100; default 100 | biometric_access_logs; DOC-03: firmas físicas de aprobaciones críticas + accesos válidos / total; código cuenta match sin separar, definir universo y n=0 |

Se observaron filtros por sede y caché Redis 15 s. La ventana temporal explícita no se observa en estas agregaciones de KPI; validar con Auto 2. Para cada KPI documentar SQL definitivo, fecha/período, denominador, unidad, reglas semáforo, política sin datos, origen de demo vs real, responsable y ejemplo calculado contra BD. En BI no confundir tablero web con Metabase final. Validar 3 drill-downs (comercial, calidad/IoT, abastecimiento); requerir captura y consulta. Para predicción exigir modelo, partición temporal sin fuga, horizonte y MAE/RMSE/MAPE (tratamiento explícito de ceros) sobre prueba; ninguna métrica ML recibida aún. Ver [hallazgos](../reports/incidentes.md).
