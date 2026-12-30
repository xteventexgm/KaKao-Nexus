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


## Corte de reconciliacion Core/BI - 2026-12-29 22:57:17 -05:00

Referencia comprobada: Core 159c724d1f1d2af3692e16bf08e9cd09e3885a74, dashboard.service.ts y PROPUESTAS_A_OTROS_EQUIPOS.md §7.4; Ops 42d6b924be87c7f3c1543c6ecfca9fbf1ce9eee1. Este cuadro sustituye la descripcion tecnica baseline anterior para comparacion API/BI; las metas coinciden con catalogo baseline. NO es aprobacion gerencial de las diferencias con DOC-03/04. Auto 2 puede implementar vistas de reconciliacion bajo esta version sin congelar semantica de negocio pendiente.

| KPI | Formula observada en Core 159c724 y universo | Meta (verde) | Ambar con datos | Denominador |
|---|---|---|---|---|
| 01 Ingresos | SUM(total_amount) ventas excluyendo ANULADA/COMPENSADA; acumulado | >=85000 USD | >=50000 y por debajo de meta | numero ventas |
| 02 Margen | 100*(ingreso-costo)/ingreso, mismo universo | >=38% | >=30 y por debajo de meta | ingresos USD >0 |
| 03 Exactitud proxy | 100*(1-abs(merma negativa acumulada)/(stock actual+abs(merma negativa acumulada))); movimientos AJUSTE_MERMA | >=98% | >=95 y por debajo de meta | stock+merma, unidades |
| 04 Cuarentena | 100*stock de lotes CUARENTENA_CALIDAD/stock total actual | <=2.5% | >2.5 y <=5 | stock unidades |
| 05 OTIF | 100*recepciones completas y a tiempo/recepciones totales | >=92% | >=80 y por debajo de meta | recepciones |
| 06 Ciclo | promedio(decided_at-created_at) en horas de todas las aprobaciones decididas (no solo OC) | <=4 h | >4 y <=8 | aprobaciones decididas |
| 07 Conversion | 100*GANADA/(GANADA+PERDIDA) | >=28% | >=18 y por debajo de meta | oportunidades cerradas |
| 08 Rotacion proxy | costo de ventas acumulado / SUM(stock actual * costo unitario producto) | >=4x | >=2 y por debajo de meta | valor monetario inventario actual USD |
| 09 Integridad clima | 100*lecturas con 16..22 C y HR 50..65% / total, ambos rangos inclusivos | >=98.5% | >=95 y por debajo de meta | lecturas de iot.telemetry_climate |
| 10 Biometria | 100*FINGERPRINT_MATCH/total eventos biometric_access_logs | >=95% | >=85 y por debajo de meta | eventos biometricos |

Semaforo restante rojo. Redondeo habitual a 2 decimales, KPI03/04 denominador 3 decimales, KPI08 denominador 2. No hay filtro temporal explicito; aplicar mismo filtro/snapshot/sede para reconciliar. No sumar totales de orden repetidos por item; construir agregaciones al grano correcto, deduplicar recepciones/ventas y no convertir ausencia de datos IoT en cumplimiento. La capa BI debe mostrar Sin datos si hasData=false, sin interpretar el cero sentinela como medicion ni colorearlo como incumplimiento. KPI08 puede tener cero real con inventario positivo y costo de venta cero; KPI04 puede tener cero real con stock positivo. Excepcion observada KPI01: 0/false/denominator 0 pero ROJO y sin note, contrario a la descripcion general Core §7.4; solicitar correccion o definicion del lider (H-02 ampliacion).

### Decisiones de negocio antes de congelar BI

- KPI01: mensual/facturada vs acumulado sin ANULADA/COMPENSADA; confirmar ventana y estados (incluye otros estados si existen).
- KPI03: indicador proxy de merma, NO contraste inventario fisico vs logico; confirmar fuente de conteo fisico y formula final. KPI04: cuarentena actual no equivale a tasa de merma.
- KPI05: grano recepcion vs OC completa a tiempo (parcialidades pueden cambiar el valor).
- KPI06: filtrar tipo OC si el indicador es Tiempo Ciclo Aprobacion OC; ahora incluye liberacion cuarentena. Evidencia local tras H-06: denominator=1 aunque no se decidio OC. Solicitar decision/fix.
- KPI08: costo de ventas acumulado/valor inventario actual vs inventario promedio y periodo anual.
- KPI09: confirmar si los rangos deben proceder de reglas configurables y no constantes, y distinguir tabla ausente de fallo de consulta; KPI10: definir universo de accesos validos y firmas fisicas criticas, no asumir que match de evento prueba aprobacion fisica.
- Periodo de KPI02/07 y metas por sede/global: confirmar con lider/BI. Para BI integrado agregar fuente, fecha de corte, denominador, hasData y evidencia por cada KPI, tres drill-downs y prueba de aislamiento por sede.

Consulta independiente 200: [diez KPIs reales del fixture local MCH](../qa/evidence/kpi-contract-159c724.json), posterior a H-06, con 80 unidades de stock y una aprobacion decidida. Es evidencia de contrato y discrepancias, no reconciliacion de numeros BI ni aprobacion definitiva.


## Propuesta de definiciones para acuerdo con lider y BI (DOC-03 p. 6) - 2026-12-30 16:09:37 -0500

Referencia normativa: DOC-03 seccion 5.2, p. 6, y DOC-04 matriz P1/P2. Candidato c6f2361 (Core 11ad161). Este cuadro responde al pendiente de Auto 2 de aprobar el catalogo. No es una instruccion de reescritura de backend, ni una aprobacion de criterios en nombre del lider. Priorizar la formula de la guia para BI; si no hay la fuente necesaria en la demo, exponer proxy identificado o "Sin datos", no fabricar mediciones.

| KPI | Formula propuesta a partir de DOC-03 y meta | Acuerdo pendiente / reconciliacion |
|---|---|---|
| 01 Ingresos | Suma de ventas facturadas no anuladas por mes y sede, >= USD 85.000/mes | Core acumula ventas excluyendo anuladas/compensadas sin filtro mensual comprobado; BI documenta ventana mensual y estados de facturacion. |
| 02 Margen bruto | 100*(ventas-costo lote)/ventas, >=38% | Mismo universo de ventas y periodo que 01, denominador ingresos >0. |
| 03 Exactitud | 100*(1-abs(stock fisico-stock logico)/total), >=98% | Acordar total de unidades y fuente conteo fisico; Core usa proxy basado en merma. Sin conteo real, declarar aproximacion o sin datos. |
| 04 Merma/cuarentena | 100*kg en cuarentena/kg almacenados, <=2.5% | Interpretar como cuarentena, no perdida definitiva. Confirmar unidad y conversion a kg cuando corresponda; reconciliar snapshot de stock. |
| 05 OTIF | 100*OC recibidas completas y a tiempo/total OC elegibles, >=92% | Acordar universo (p. ej. OC cuyo plazo vence en el periodo) y consolidar recepciones parciales por OC. Core usa grano recepcion. |
| 06 Ciclo aprobacion OC | Promedio de horas entre created_at y decided_at de solicitudes ORDEN_COMPRA decididas, <=4 h | Filtro OC ya aplicado en 11ad161 y retest negativo diferencial PASS. Confirmar periodo y conjunto de decisiones, caso positivo real con QA-03. |
| 07 Conversion | 100*oportunidades ganadas/oportunidades cerradas, >=28% | Acordar periodo de cierre con BI; no incluir abiertas en denominador. |
| 08 Rotacion | Costo de ventas del periodo anual/valor promedio del inventario del mismo periodo, >=4x/anio | Acordar promedio y ventana anual; Core usa costo acumulado/valor del stock actual, etiquetar proxy si se conserva. |
| 09 Integridad climatica | 100*lecturas dentro de 16-22 C y 50-65% HR/total de lecturas, >=98.5% | Rangos inclusivos del catalogo DOC-03; la regla operativa configurable de alerta no equivale al KPI salvo acuerdo explicito. |
| 10 Cumplimiento biometrico | 100*(aprobaciones criticas con firma fisica + accesos validos)/total de eventos u operaciones elegibles, >=95% | Acordar denominador sin doble conteo y fuente de firmas/accesos; Core cuenta FINGERPRINT_MATCH/total eventos. No sustituir firma real por simulacion. |

Criterios comunes propuestos: filtros de sede autorizados y ventana visible; sin denominador valido o fuente disponible, mostrar Sin datos (no cero medido), con nota y estado de ausencia; conservar cero autentico cuando n>0. Aplicar metas de DOC-03. Los umbrales ambar intermedios existentes de Core se pueden mantener para demo si el equipo los acuerda; no son metas adicionales.

Cambios comprobados de Core 11ad161: KPI-01 n=0 AMBAR con nota; KPI-06 filtra ORDEN_COMPRA. [Retest inicial](../qa/evidence/retest-kpi-c6f2361.json), [diferencial](../qa/evidence/retest-kpi06-diferencial-c6f2361.json). Web sigue con H-02 (sin datos mostrado como cero). No hay tablas analytics en el snapshot local, por lo que la conciliacion SQL final no se declara ejecutada. Auto 2 puede desarrollar ETL/Metabase sin esperar cambios de tecnologia ni reabrir los casos aprobados; documentar diferencias de grano/periodo y obtener acuerdo puntual antes de cerrar catalogo. Estado: PROPUESTO, pendiente de confirmacion lider/BI.
