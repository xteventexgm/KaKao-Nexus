# Informe de pruebas y evidencia

**Corte 29/12/2026 — versión preliminar.** Alcance: nueve tipos obligatorios de DOC-04 §5. QA ha ejecutado smoke HTTP y negativas de lectura en el backend local aislado, no contra el sistema integrado.

| Tipo | Estado | Evidencia / siguiente acción |
|---|---|---|
| Unitarias | Reportadas por Dev 1 | 15/15 según [reporte de backend](../qa/evidence/backend-test-results.md); repetir en versión final, cubrir umbrales |
| Integración | Reportadas por Dev 1 | 6/6 mismo reporte, revisar OC, cuarentena y transacción |
| E2E Playwright | Pendiente | Venta, excursión y OC biométrica en entorno demo |
| MQTT | Pendiente | QoS, ACL, LWT, buffer / reconexión con Auto 1 |
| Carga | Script preparado | [k6](../qa/load-k6/README.md); 30 -> 5/25 y p95, stock final cero |
| Negativa | Parcialmente ejecutada en API local | [RBAC/SoD](../qa/negative-auth/README.md); chat injection aparte |
| Escaneo | Pendiente | Gitleaks, npm audit y Trivy final |
| Backup/restore | Pendiente | Comparar conteos y consultas en BD temporal; solicitar salida Auto 2 |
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
