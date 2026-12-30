# Plan inicial de QA

**Corte:** 29/12/2026. Estados iniciales: no ejecutado, excepto resultados previos explícitamente reportados por terceros.

| ID | Tipo / alcance | Preparación y criterio de aprobación | Evidencia |
|---|---|---|---|
| QA-01 | E2E venta web | Stock demo; venta válida en UI; verificar stock/kardex y venta | Captura, respuesta, consulta posterior |
| QA-02 | E2E excursión IoT | Sensor demo; evento MQTT fuera de umbral; alerta y lote CUARENTENA_CALIDAD; despacho/venta bloqueado; sugerencia SCM | Payload sin secretos, logs, UI, estado API |
| QA-03 | E2E OC crítica | OC >2000; usuario creador distinto del aprobador; firma bio-01 con equipo IoT, OC aprobada y audit log | Registro físico autorizado y estados |
| QA-04 | k6 concurrencia | Fixture aislado de 5 unidades; exactamente 30 intentos simultáneos de 1 unidad con claves idempotentes distintas; 5×201, 25×409, stock=0; p95 reportado | Resumen k6 + API/DB posterior |
| QA-05 | Negativa sede | Gerente Quito intenta recurso de Machala; 403 y auditoría | HTTP y trace_id |
| QA-06 | Negativa auditor | POST autorizado solo a rol de escritura; auditor recibe 403 | HTTP y auditoría |
| QA-07 | Negativa SoD | Creador intenta aprobar propia OC; 403 y estado sin cambiar | HTTP y aprobación |
| QA-08 | Negativa IA | Intento explícito de consulta de sede ajena desde rol restringido; sin fuga de datos, bloqueo verificable | Respuesta y logs sin secretos |
| QA-09 | MQTT | Pub/sub, QoS 0/1/2, ACL ajena denegada, LWT y reconexión/buffer | Logs broker y cliente |
| QA-10 | Backup/restore | Auto 2 respalda y restaura en BD temporal; comparar conteos y consultas | Logs y conteos antes/después |
| QA-11 | Unit/integración | Revisar resultados Jest/Supertest; repetir si hay cambios | Backend reporta 15/15 y 6/6; sin reejecución QA |
| QA-12 | Dependencias / secretos | Auto 2 ejecuta Gitleaks, npm audit/Trivy; registrar hallazgos/resolución | Logs CI versionados |

**Precondiciones:** URL de pruebas, versión fija, usuarios demo autorizados, disponibilidad hardware, datos reproducibles y aprobación del responsable del ambiente. Prohibido ejecutar carga, borrado o fallos sobre producción. No usar resultados de 20 intentos del backend como sustituto del escenario k6 de 30.

## Formato de incidentes
ID | fecha | requisito | pasos reproducibles | esperado/observado | severidad | evidencia | responsable | commit de corrección | retest. Registrar solo incidentes reales.


Actualizacion 29/12/2026 21:20:55 UTC-05:00: QA-04 PASS funcional sobre Core 34fbf16 local, tras retest de solo lectura de postcondiciones. 30/5/25, stock cero, cinco salidas y cinco facturas; p95 225.26 ms. [Informe](../reports/informe-pruebas.md). Regresion pendiente en ambiente integrado.


Actualizacion 29/12/2026 21:44:08 UTC-05:00: QA-01 PASS (Playwright 1/1, caso 4954 ms, web d2111b4 y Core 34fbf16), venta, stock y kardex verificados junto con factura posterior. QA-02/03 pendientes de MQTT/firma fisica. [Informe](../reports/informe-pruebas.md).


Actualizacion 29/12/2026 21:59:46 UTC-05:00: QA-12 npm audit ejecutado en backend/web/movil/Playwright, hallazgos H-08 registrados. Ver [detalle](security/README.md). Gitleaks/Trivy no ejecutados, resultado global parcial.


Actualizacion 29/12/2026 22:05:58 UTC-05:00: QA-10 PASS local, 8/8 etapas, 5/5 comparaciones, 32 tablas/129 filas, fuente estable y temporales eliminados. [Evidencia](evidence/QA-10-local-restore-36d1a95768a44b03af0fde3ca6026ccb.json). Repetir restore con version integrada y datos IoT/analytics poblados.


Actualizacion 2026-12-29 23:09:26 -05:00 : QA-01 y QA-04 retests PASS sobre Core 159c724 (Web d2111b4). QA-01 stock 50->49 y factura; QA-04 30 intentos, 5 ventas facturadas, 25 conflictos de stock, stock cero, p95 234.44 ms, kardex consistente. [Informe](../reports/informe-pruebas.md). H-06 y H-07 API local aprobados; QA-02/03, integracion Ops y tratamiento H-08 pendientes.

Actualizacion 2026-12-30 12:16:05 -05:00 : QA-02 PASS funcional API/MQTT (14/14 mas DB y auditoria PASS), pendiente evidencia UI. QA-09 transporte/simulador local PASS (ACL/TLS, QoS 0/1/2, sesiones, LWT, retain e ingesta). QA-03 fisico pendiente. [Informe](../reports/informe-pruebas.md), [detalle](retest-iot-c6f2361.md).
