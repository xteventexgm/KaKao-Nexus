# Informe de pruebas y evidencia

**Corte 29/12/2026 — versión preliminar.** Alcance: nueve tipos obligatorios de DOC-04 §5. QA ha ejecutado smoke HTTP y negativas de lectura en el backend local aislado, no contra el sistema integrado.

| Tipo | Estado | Evidencia / siguiente acción |
|---|---|---|
| Unitarias | Reportadas por Dev 1 | 15/15 según [reporte de backend](../qa/evidence/backend-test-results.md); repetir en versión final, cubrir umbrales |
| Integración | Reportadas por Dev 1 | 6/6 mismo reporte, revisar OC, cuarentena y transacción |
| E2E Playwright | 1/3 PASS local | QA-01 venta web aprobada; excursión y OC biométrica en entorno demo |
| MQTT | Pendiente | QoS, ACL, LWT, buffer / reconexión con Auto 1 |
| Carga | PASS en backend local | [QA-04 k6](../qa/load-k6/README.md); 30 intentos, 5/25, stock final 0, p95 225.26 ms; falta regresion integrada |
| Negativa | Parcialmente ejecutada en API local | [RBAC/SoD](../qa/negative-auth/README.md); chat injection aparte |
| Escaneo | Parcial: npm audit ejecutado | [QA-12](../qa/security/README.md); hallazgos en Core/Web/Movil, Gitleaks y Trivy pendientes |
| Backup/restore | PASS local | [QA-10](../qa/backup-restore/README.md); 32 tablas, 129 filas, 5/5 comparaciones; falta regresion integrada |
| Incidentes | Inspección iniciada | [hallazgos](incidentes.md); reproducir, corregir, retest |

Los reportes de terceros no se presentan como pruebas propias. No extrapolar los resultados de 20 intentos del backend al caso de 30 de k6. Preflight y seguridad: [entorno QA](../qa/entorno-pruebas.md). Cada prueba deberá ir con commit, ambiente, hora, fixture, resultado esperado y observado, estado REAL, responsable y evidencia redactada.

## Resumen para cierre
Todavía no hay fundamento para declarar aprobación global. Registrar el número de pruebas ejecutadas, aprobadas, fallidas y bloqueadas únicamente al cerrar las ejecuciones reales. La métrica de cobertura debe usar casos definidos como denominador y las pruebas aprobadas como numerador independiente; el éxito de una suite no compensa otra bloqueada.


## Ejecución independiente 29/12/2026 21:05:55 (UTC-05:00)

Backend Core 34fbf16, entorno Docker QA local, fixtures demo. [Evidencia JSON](../qa/evidence/smoke-backend-2026-12-29.json): 15 casos PASS, 0 FAIL. Health (2), sesión/perfiles/control sin JWT (5), aislamiento de sede QR/kardex/dashboard/AI tools (6), QR público (1), KPI-09 sin muestras (1). H-04: propios HTTP 200 y ajenos 403; falta correlacionar audit_logs. H-02: KPI-09=0, hasData=false, denominador=0; KPI-05 y 10 también observados sin datos. H-01 y H-03: datos observados, falta cálculo independiente controlado y validar UI. No se ejecutaron mutaciones de negocio, SoD, carga, web/móvil ni hardware real. QA08 aquí cubre solo herramienta API, no chat IA. No extrapolar al sistema integrado. El script `qa/smoke-backend-local.mjs` requiere QA_TEST_CONFIRM=FIXTURE_DEMO_AUTORIZADO, QA_DEMO_PASSWORD por variable de proceso y opcional QA_REPORT_PATH; solo loopback. No imprime credenciales/tokens ni perfiles.


## Retest negativo y auditoria - 29/12/2026 21:14:13 (UTC-05:00)

Backend Core 34fbf16, Docker QA local con datos demo. [Resultado negativo](../qa/evidence/negative-auth-b659d8e7-3bc1-4c7a-b9dd-001b18ab5f47.json): cuatro casos PASS, cero FAIL; la solicitud APR-2027-0042 sigue PENDIENTE despues del intento de autoaprobacion. Los cuatro rechazos fueron HTTP 403: dashboard de otra sede, AI tools de otra sede, escritura de auditor y autoaprobacion SoD. No se verifico el asistente conversacional ni una firma fisica.

[Consulta de auditoria](../qa/evidence/audit-access-denied-2026-12-29.json): 8/8 rechazos de las dos ejecuciones tienen un registro ACCESS_DENIED con HTTP 403. Tres se correlacionan por trace ID, endpoint y hora; cinco solo por endpoint y ventana temporal (traceId=unknown). Esto constituye la incidencia de trazabilidad H-07, no una falla del control de acceso. No prueba inmutabilidad de la tabla ni observabilidad integrada. H-04: retest PASS para QR/kardex propios y cruzados, incluyendo registros auditables; repetir en version final.

Acumulado: 19 aserciones HTTP de smoke y negativa (15+4, con dos escenarios repetidos) y 8 verificaciones de registros auditados. No representar como 27 casos funcionales distintos. Sin fallos de autorizacion en los casos ejecutados; una incidencia de correlacion. Pendientes carga, E2E, MQTT, BI/IA, hardware, escaneo y restore.


## QA-04 - Carga y concurrencia (29/12/2026 21:19:53 - 21:20:55 UTC-05:00)

Responsable: Docs/QA. Backend Core 34fbf16dbd44eddd1c26395abf89669e78ef8ccc, Docker local aislado, k6 2.4.0, lote QR-DEMO-CONC-001, bodega BOD-MCH-A, sede SEDE-MCH, cliente demo CLI-B2B-001, gerente de sede. Run ID 8e4ba0c4-0c56-428a-b3e3-65d4338d26b1. Preflight: 5 unidades disponibles, bodega desbloqueada, cero ventas y cero movimientos del lote. 30 usuarios virtuales, una iteracion por usuario, claves idempotentes distintas.

| Indicador | Esperado | Observado |
|---|---:|---:|
| Intentos de venta | 30 | 30 |
| Ventas HTTP 201 | 5 | 5 |
| Conflictos HTTP 409 por stock insuficiente | 25 | 25 |
| Respuestas inesperadas | 0 | 0 |
| Stock final | 0 | 0 |
| Ventas persistidas del run | 5 | 5 |
| Salidas de kardex vinculadas a ventas distintas | 5 | 5 |
| Facturas emitidas vinculadas | 5 (verificacion adicional) | 5 |

Latencia de POST ventas: promedio 207.37 ms, mediana 215.69 ms, p95 225.26 ms, maximo 226.85 ms. Las 30 aserciones HTTP y los seis umbrales de k6 pasaron; exit code 0. Los conflictos esperados se consideran respuestas correctas, no errores inesperados. No existe aun SLA de latencia acordado; se reporta el valor medido, sin afirmar cumplimiento de SLA ni capacidad de produccion.

El comprobador de postcondiciones original marco FAIL porque solo aceptaba CONFIRMADA; el consumidor de facturas (src/infra/rabbitmq/invoice.consumer.ts) cambia el estado a FACTURADA al emitir la factura. Se conserva el reporte inicial, se corrige el comprobador para admitir ambos estados validos y se realiza una nueva consulta de solo lectura (sin repetir carga ni mutar el fixture). Retest independiente: 10/10 comprobaciones PASS, cinco ventas FACTURADA, cinco facturas EMITIDA, cinco movimientos SALIDA_VENTA de -1 vinculados uno a uno a las ventas y saldos 4,3,2,1,0 (conjunto observado). **Resultado funcional QA-04: PASS en esta version local**. El fallo inicial corresponde al comprobador QA, no al backend. El lote quedo agotado; no repetir sin fixture nuevo/restaurado de forma controlada.

Evidencias: [resumen k6 original](../qa/evidence/k6-concurrencia-8e4ba0c4-0c56-428a-b3e3-65d4338d26b1.json), [postcondiciones originales](../qa/evidence/k6-postconditions-8e4ba0c4-0c56-428a-b3e3-65d4338d26b1.json), [retest de solo lectura](../qa/evidence/k6-readonly-retest-8e4ba0c4-0c56-428a-b3e3-65d4338d26b1.json). La prueba no acredita web, MQTT, hardware, ni capacidad sostenida; repetir sobre la version integrada. No sumar los 30 intentos como 30 casos funcionales independientes.


## Smoke web y retest H-02 - 29/12/2026 21:31:32 UTC-05:00

Frontend web d2111b4 (sin diferencias en team-core/web respecto de Core 34fbf16), backend Docker QA 34fbf16. Copia local aislada fuera del repositorio, Next.js 16.5.3; npm ci instalo 553 paquetes. Frontend ligado a 127.0.0.1:3000; navegar por http://localhost:3000 para respetar CORS. Verificado OPTIONS login desde http://localhost:3000 HTTP 204 con ACAO correcto; origen http://127.0.0.1:3000 devuelve 500 sin ACAO, no se usa en esta prueba. No se modificaron los archivos de Core en Git.

Playwright Chromium: 4/4 comprobaciones smoke PASS (pagina de login 200, login real 201, navegacion a Centro Gerencial, diez KPI API 200 y diez tarjetas visibles). Tres comprobaciones especificas de presentacion H-02 FAIL: KPI-05, KPI-09 y KPI-10 tienen hasData=false, denominator=0, value=0 y status AMBAR en API, pero las tarjetas muestran 0 % y AMBAR sin texto "Sin datos" ni equivalente. El backend ya distingue ausencia de muestras; la UI baseline no lo comunica. No se modificaron datos de negocio.

Evidencia [JSON](../qa/evidence/web-smoke-2026-12-29.json) y [captura de las tarjetas](../qa/evidence/web-smoke-2026-12-29-kpis.png) (solo datos demo). El smoke no equivale a QA-01, QA-02 ni QA-03. QA-01 necesita un nuevo lote demo con stock, porque el fixture de carga quedo agotado; no resetear la base indiscriminadamente. QA-02 y QA-03 siguen pendientes de MQTT y lector fisico.


## QA-01 - Venta web, stock y kardex - 29/12/2026 21:44:08 UTC-05:00

Responsable: Docs/QA. Frontend d2111b4, backend 34fbf16, entorno Docker aislado, Playwright Chromium. Nuevo fixture QR-QA-WEB-13F6F19D, sede MCH, bodega BOD-MCH-A y cliente demo CLI-B2B-001. Preparado mediante creacion de lote, OC demo OC-2026-3925 por USD 2 y recepcion simulada completa de 2 unidades; sin foto fisica (politica local permite documento opcional). No es prueba de recepcion real. Se conserva el lote de k6 agotado.

| Asercion | Esperado | Observado |
|---|---|---|
| Inicio de sesion real e identidad de sede | Valido | PASS |
| Venta por formulario web | HTTP 201 | PASS |
| Stock inicial / final | 2 / 1 | 2 / 1 |
| Movimiento asociado a venta | SALIDA_VENTA, -1 | PASS; saldo 1 |
| Confirmacion en interfaz | Numero de orden visible | PASS |
| Factura emitida (consulta posterior) | Factura EMITIDA | PASS; venta FACTURADA |
| Lote de carga anterior | Stock 0 intacto | 0 |

Playwright: 1 passed, duracion del caso 4954 ms, 0 reintentos. Orden VTA-2026-804594. **QA-01 PASS local**, primer caso E2E obligatorio; QA-02 y QA-03 siguen no ejecutados. El tiempo del caso no es una medicion de latencia API. [Fixture](../qa/evidence/web-sale-fixture-13f6f19d-2540-411e-a2e5-558fbbb8618f.json) y [reporte sanitizado + consulta posterior](../qa/evidence/QA-01-web-sale-2026-12-29.json). H-05: se observo una recepcion simulada HTTP 201 sin documento en la configuracion local; no demuestra cumplimiento de la politica de evidencia fisica. Se requiere decidir si REQUIRE_RECEPTION_DOCUMENT=true en la version de entrega.


## QA-12 - Escaneo de dependencias - 29/12/2026 21:58:43 UTC-05:00

npm audit, lockfiles verificados contra Git, sin actualizaciones: backend 34fbf16 (59 alertas, 10 altas; produccion 56, 10 altas), web d2111b4 (6, 2 criticas de desarrollo y 3 altas; produccion 1 alta), movil d2111b4 (16, 11 altas; produccion 11, 6 altas), QA Playwright c5b4081 (0). Las cifras son paquetes afectados por advisories npm, no vulnerabilidades explotadas ni necesariamente unicas. Estado QA-12 parcial: npm audit ejecutado, hallazgos abiertos H-08; Gitleaks y Trivy no ejecutados. Preflight de nombres de .env y archivos de claves limpio en Git local, no prueba ausencia de secretos en contenido. [Informe y evidencias](../qa/security/README.md). Repetir en version candidata.


Actualizacion QA-10 (29/12/2026): se preparo un verificador de backup/restore para el entorno local 34fbf16, restringido a contenedor QA, base temporal, comparacion de esquemas/extension/conteos y agregados. Validacion sintactica OK; ejecucion bloqueada por permisos Docker de la sesion del asistente. Pendiente ejecucion en PowerShell normal y evidencia. Ver [procedimiento](../qa/backup-restore/README.md). No se declaran resultados.


## QA-10 - Backup y restore ejecutado (29/12/2026 22:05:36-22:05:58 UTC-05:00)

Kevin (Docs/QA) ejecuto en PowerShell normal el verificador sobre PostgreSQL/TimescaleDB local QA (Core 34fbf16). 8 etapas PASS, dump 100966 bytes, SHA-256 registrado, base temporal unica restaurada, 5/5 comparaciones PASS: fuente estable, esquemas, extensiones, conteos de tablas y agregados de negocio. 32 tablas public, 129 filas antes y despues; seis ventas (USD 45), 121 unidades en stock, seis facturas, siete movimientos, 34 auditorias y una aprobacion pendiente conservados. Limpieza confirmada de base temporal y dump; la BD fuente no se sobrescribio. Duracion aproximada 22.02 s (no RTO de produccion). pg_dump advirtio restricciones circulares continuous_agg; restauracion completa con --exit-on-error y pre/post Timescale PASS sin desactivar restricciones. [Evidencia](../qa/evidence/QA-10-local-restore-36d1a95768a44b03af0fde3ca6026ccb.json). Resultado PASS local; iot/analytics solo esquemas existentes, sin tablas de negocio en este stack. Pendiente restore integrado y archivos/otros servicios; no afirmar igualdad de todos los campos ni recuperacion de produccion.


## Regresion backend corregido - 2026-12-29 22:24:02 -05:00

Snapshot 159c724, 4001, stack nuevo y anterior saludables segun consola de Kevin; smoke independiente 15/15 PASS, H-07 8/8 PASS en HTTP y auditoria, CORS 4/4 PASS. Ver [plan y evidencia](../qa/retest-core-159c724.md). Escaneo Gitleaks 8.30.1 exit 0, cero hallazgos Git local --all; Trivy instalado y pendiente de ejecucion. No se certifica seguridad integral ni regresion E2E completa.


## Avance QA-12 y H-06 - 2026-12-29 22:39:31 -05:00

Trivy imagen 159c724: 512 registros, 1 critica y 119 altas (OS 91 critico/alto y Node 29 altas); H-08 abierto. [Detalle](../qa/security/README.md). H-06 API local 12/12 PASS y fixtures independientes 50/5 intactas, liberacion demo con stock 25; [evidencia](../qa/evidence/retest-h06-159c724.json). Se espera UI/movil y hardware para validar el proceso integral. No equivale a QA-01 E2E ni QA-03 fisico.


## Regresion funcional - 2026-12-29 23:09:26 -05:00

| Caso | Baseline 34fbf16 | Backend 159c724 | Resultado local |
|---|---|---|---|
| QA-04 k6 | 30 intentos / 5 exitos / 25 conflictos; p95 225.26 ms | 30/5/25; p95 234.44 ms; 5 facturas, 5 kardex, stock 0; lectura 10/10 PASS | PASS funcional en ambos, no afirmar degradacion estable ni SLA con una sola corrida |
| QA-01 Web d2111b4 | 2->1, 1/1 PASS | 50->49, 1/1 PASS (6159 ms), 7/7 postcondiciones | PASS en ambos |

Regresion independiente con fixtures distintos y backend nuevo aislado; no comparacion de rendimiento controlada. [QA-04](../qa/load-k6/README.md), [QA-01](../qa/e2e-playwright/README.md). Mantener las pruebas integradas pendientes y H-02/H-05/H-08 sin cierre indebido.


## Retest de seguridad H-08 — 2026-12-30 11:18:42 -05:00

Trivy 0.77.0, imagen integrada c6f2361 (Alpine 3.25.1): 16 registros frente a 512 (reduccion 96,88%), 0 criticos, 3 altos (un mismo CVE en tres paquetes BusyBox, versiones corregidas disponibles segun escaner), 10 medios, 3 bajos. Node: cuatro registros medios y cero altos/criticos. Se verifica mitigacion significativa; no es certificacion de seguridad ni ausencia de vulnerabilidades. H-08 backend: retest de mitigacion conforme, riesgo residual para revision del lider; no bloqueante por si solo para demo local, pendiente decision de equipo. H-08 Web/Movil permanece pendiente. Avisos Trivy sobre lista EOL y severidad de proveedores, sin interpretar como fin de soporte. [Evidencia minimizada](../qa/evidence/trivy-backend-c6f2361-minimized.json). No modificar imagen o dependencias desde QA; actualizacion compatible de paquetes como propuesta, no requisito adicional.

## Retests funcionales y observabilidad — 2026-12-30 11:22:56 -05:00

- H-06 API: 12/12 PASS en c6f2361; solicitud de liberacion, SoD 403 y auditoria, aprobacion por gerente general, lote 25 unidades disponible. No representa biometria fisica. [Evidencia](../qa/evidence/retest-h06-c6f2361.json).
- KPI-06: tras decidir una liberacion (tipo no OC), API devuelve denominador=0, AMBAR, hasData=false; bandeja con 1 OC pendiente y 1 decision de otro tipo. PASS del filtro diferencial; OC aprobada real y tiempo positivo pendientes de QA-03, no sustituir huella. [Evidencia](../qa/evidence/retest-kpi06-diferencial-c6f2361.json).
- Una venta API sobre lote liberado QR-MCH-QUAR-001 devuelve 201; stock 25->24, kardex -1. Se observa inicialmente CONFIRMADA, la asercion inmediata de factura fue FAIL por haber consultado antes del procesamiento asincrono; retest de solo lectura posterior confirma FACTURADA, factura EMITIDA. Trace ID coincide en Tempo y Loki (201). No se repitio venta, no es QA-01 web. Fixtures QR-MCH-WEB-001 (50) y QR-DEMO-CONC-001 (5) intactas. [Registro inicial](../qa/evidence/retest-sale-otel-c6f2361.json) y [verificacion posterior](../qa/evidence/retest-sale-otel-followup-c6f2361.json).
- Grafana: dashboard de 13 paneles provisionado; consultas PromQL de RPS y latencia p95 retornan series finitas. Tres paneles de spans/logs sin series por nombre de metricas internas: Prometheus ofrece `otelcol_receiver_accepted_spans`, `otelcol_receiver_accepted_log_records`, `otelcol_exporter_sent_spans` sin sufijo `_total`. Consultas alternativas devuelven datos. Algunos paneles con fallback a cero requieren misma revision. Observacion puntual para Ops: alinear nombres de consultas con metricas observadas en runtime; no cambiar tecnologia ni bloquear el flujo de negocio. Captura visual de Grafana y prueba conjunta pendientes. [Evidencia](../qa/evidence/retest-grafana-c6f2361.json).
- QA-01 web integrado: servidor Next no se pudo iniciar desde el contexto de asistente, pendiente arranque manual. QA-01 previo conserva evidencia PASS; no se declara nueva prueba E2E. REQ-QA-10 señales de login, 403 y venta 201 verificadas en entorno local; falta confirmacion de paneles visuales, diagnostico y coordinacion con Ops. No se modifica codigo de otros equipos.
## Retest IoT integrado c6f2361 - 2026-12-30 12:16:05 -05:00

| Caso | Resultado | Limite / evidencia |
|---|---|---|
| QA-02 | PASS funcional API/MQTT, 14/14 + DB/auditoria PASS | UI pendiente; simulador env-02, GYE 120 -> 120, cuarentena, alerta, sugerencia, venta 409, no duplicado, Machala intacta. [API](../qa/evidence/QA-02-climate-c6f2361.json), [DB](../qa/evidence/QA-02-db-c6f2361.json) |
| QA-09 | PASS local de transporte e ingesta | 4/4 ACL/TLS + 7/7 ingesta + 8/8 sesion; QoS 0/1/2, reconexion/buffer del broker, LWT, retain, idempotencia, tardio y dead letter. [ACL](../qa/evidence/QA-09-mqtt-acl-tls-c6f2361.json), [ingesta](../qa/evidence/QA-09-ingestion-c6f2361.json), [sesion](../qa/evidence/QA-09-session-c6f2361.json) |
| QA-03 | PENDIENTE | Firma fisica y OC critica coordinada; no simular huella. |

[Protocolo y detalle del arranque](../qa/retest-iot-c6f2361.md). Healthcheck HTTP local verificado; no cambio de tecnologia ni fuente de Auto 1. Observacion comunicada por Kevin al equipo. QA-02 no se declara E2E visual completo hasta validar Web; QA-09 no certifica hardware ni buffer local del firmware.


## Cierre funcional y visual QA-02 local - 2026-12-30 12:27:47 -05:00

QA-02 PASS en c6f2361 (Web d2111b4 sin cambios versionados): MQTT/API/DB previamente aprobados, ERP, certificado R-CLIM-01, sugerencia SCM, gemelo digital y alerta persistente comprobados posteriormente en Web. Retest visual 3/3 tras selector inicial incorrecto; venta desde Web 5/5, HTTP 409 y aviso visible, stock GYE 120 y kardex/ventas sin cambios; Machala 50/5 intacta. Evidencia secuencial con sensor simulado, no captura en vivo durante publicacion ni hardware fisico. [Detalle y capturas](../qa/retest-iot-c6f2361.md), [retest visual](../qa/evidence/QA-02-web-followup-c6f2361.json), [rechazo Web](../qa/evidence/QA-02-web-sale-denied-c6f2361.json). QA-03 requiere coordinacion del lector real; QA-09 conserva alcance local documentado.


## Regresion integrada QA-01 / QA-04 - 2026-12-30 12:33:05 -05:00

QA-01 Web d2111b4 + Core c6f2361: Playwright 1/1 PASS (3727 ms, 0 retries), lote QR-MCH-WEB-001 stock 50->49, una venta HTTP 201, kardex -1, FACTURADA y factura EMITIDA, 7/7 postcondiciones. QA-04 k6 2.4.0 Core c6f2361: 30 VU/30 intentos, 5 HTTP 201, 25 HTTP 409 por stock insuficiente, cero inesperadas, stock 5->0, cinco ventas FACTURADA, cinco facturas EMITIDA y cinco salidas -1, p95 358.02 ms; retest de lectura 10/10 PASS tras QA-01. Lotes separados, no reset ni repeticion. La comprobacion de ventas en lanzador k6 se limita al lote de concurrencia para admitir otras ventas demo independientes; no se cambian umbrales. No es capacidad de produccion ni comparacion controlada de rendimiento. [QA-01](../qa/evidence/QA-01-web-sale-c6f2361.json), [QA-04 k6](../qa/evidence/k6-concurrencia-0fdb2b82-5acf-4170-a4d9-010dd0b56847.json), [postcondiciones](../qa/evidence/k6-postconditions-0fdb2b82-5acf-4170-a4d9-010dd0b56847.json), [retest](../qa/evidence/k6-readonly-retest-0fdb2b82-5acf-4170-a4d9-010dd0b56847.json). QA-10 integrado preparado, pendiente ejecucion por Kevin; QA-03 requiere lector fisico.


## Retest integrado QA-10 - 2026-12-30 12:37:29 -05:00

QA-10 PASS local integrado c6f2361: 8/8 etapas, 5/5 comparaciones, 36 tablas y 142 filas (public 32/136, iot 4/6: 4 muestras clima y 2 dead letters), tres esquemas, extensiones pgcrypto 1.4 y TimescaleDB 2.32.3. Dump completo 117175 bytes, duracion 20,97 s (local); 7 ventas, 7 facturas, 33 registros auditoria, stock agregado 193, movimientos -7 y una aprobacion pendiente coinciden; fuente estable segun checks, base y archivo temporales eliminados. Advertencia de FK circular continuous_agg no bloqueante en esta corrida, sin desactivar constraints. El esquema analytics existe pero no tiene tablas en esta captura; no se certifica restauracion de datos ETL ni recuperacion de toda la infraestructura. No es RTO/RPO productivo. [Evidencia](../qa/evidence/QA-10-local-restore-dbeb70288d5648fcb3105b71b0d16df7.json). QA-03 pendiente de lector fisico; BI se conserva pendiente de evidencia segun alcance de su responsable.


## Retest visual dashboard — 2026-12-30 12:43:57 -05:00

Login y 10/10 KPI visibles PASS; H-02 permanece reproducible para 05/06/07/09/10, mismo hallazgo de representación sin datos. [Resultado](../qa/evidence/web-dashboard-c6f2361.json). No se declaran aprobadas fórmulas ni dashboards Metabase/IA.
