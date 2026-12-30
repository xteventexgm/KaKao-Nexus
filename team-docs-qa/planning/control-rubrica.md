# Control de los 15 entregables oficiales

**Fecha de corte:** 29/12/2026. **Fuente:** Proyecto de Molina, sección 13; DOC-01 pp. 4–5; DOC-04 pp. 6–7.
**Baseline:** main `d2111b42`. Estado inicial, no certificación.

| N.º | Entregable | Responsable / apoyo | Estado inicial | Criterio de aceptación / evidencia requerida |
|---:|---|---|---|---|
| 1 | Repositorio e historial | Todos / líder | Parcial | Historial real de 5 integrantes, CODEOWNERS actualizado, versión/tag final |
| 2 | Web desplegada y móvil ejecutable | Dev 2, Auto 2 | Parcial | HTTPS accesible, APK instalado y conexión a API demostrada |
| 3 | Backend/API desplegado y documentado | Dev 1, Auto 2 | Parcial | OpenAPI en contracts existe; Swagger, health y despliegue comprobados |
| 4 | Broker y dispositivos | Auto 1 | Pendiente | EMQX MQTT 5, sensores reales/simulados y lector físico con evidencia |
| 5 | Modelo y diccionario de datos | Docs/QA, Dev 1, Auto 1/2 | Borrador | DER, tablas y tipos de tres esquemas; índices; EXPLAIN ANALYZE trazable |
| 6 | C4 contexto/contenedores/componentes | Docs/QA | Borrador | C4 niveles 1–3 en Markdown y PNG; revisión de servicios e integración pendientes |
| 7 | Despliegue | Docs/QA, Auto 2 | Borrador | Diagrama Markdown y PNG LAN/VPN y objetivo HTTPS; nodos/puertos/red/configuración final por confirmar |
| 8 | BPMN AS-IS/TO-BE | Docs/QA | Validado en Bizagi; aprobación funcional pendiente | 4 BPMN y PNG; matriz causal; Validar todo sin errores, advertencias ni sugerencias (29/12/2026); evidencia en qa/evidence. Pendiente cotejo con equipos. |
| 9 | BI y KPI | Auto 2, Docs/QA | Parcial | ≥8 KPI, ≥1 IoT; objetivo 10/2; 3 drill-downs; modelo predictivo evaluado |
| 10 | Informe técnico IoT | Auto 1, Docs/QA | Borrador | Dispositivos, tópicos, QoS, ACL/TLS, reglas y telemetría real |
| 11 | Arquitectura, ADR, seguridad, resiliencia, OTel | Docs/QA, Auto 2 | Borrador | 6 ADR, controles OWASP, fallos degradados y trazas verificables |
| 12 | Informe de pruebas | Todos / Docs/QA | Parcial | Unit/integración, ≥3 E2E, MQTT, k6, negativas, escaneo, restore e incidentes |
| 13 | Manual instalación/config/despliegue | Docs/QA, Auto 2 | Borrador | Reproducir instalación, health, migración, seed, hardware, TLS y restore |
| 14 | Manual ejecutivo | Docs/QA | Borrador | Capturas actuales, interpretación KPI y flujos web/móvil/IA |
| 15 | Defensa técnica y gerencial | Todos / Docs/QA | Borrador | Guion de 20 min, ensayo cronometrado y respuesta a cambio inesperado |

## Evidencia recibida
- `team-docs-qa/qa/evidence/backend-test-results.md`: 15/15 unitarias y 6/6 integración reportadas por el equipo, no reejecutadas por QA.
- `team-docs-qa/qa/evidence/backend-explain-analyze.md`: tres planes SQL reportados. Verificar formato y reproducibilidad.
- Capturas web y APK entregado por integrante: material de referencia; no equivalen a aceptación funcional.
- `packages/contracts/openapi.json`, `team-core/backend/prisma/schema.prisma`, `team-automation/ops/docker-compose.yml`: insumos estáticos vigentes en baseline.

## Registro de evidencias a completar
Por cada ejecución: ID, requisito, ambiente, commit, hora, datos demo, resultado esperado/observado, PASS/FAIL/BLOQUEADO, enlace a log/captura, responsable, retest. No almacenar JWT, claves, datos biométricos ni contraseñas.

## Actualización de integración (29/12/2026)

- Rama Docs/QA publicada; trabajo separado de main.
- Pruebas E2E y k6 pendientes de correcciones del backend y automatizaciones. Preparados scripts k6 y autorización negativa, sin ejecución.
- Entorno LAN/Radmin VPN acordado para pruebas; URL, fixture, acceso APK y despliegue final HTTPS todavía por confirmar.
- Ver `estado-integracion-2026-12-29.md` y `../qa/entorno-pruebas.md`.

## Avance de documentación y pruebas (29/12/2026, segundo bloque)

- Informes preliminares de IoT, arquitectura/seguridad/OTel, gobernanza IA (6 riesgos), pruebas e incidentes; manuales de instalación y ejecutivo; guion de defensa de 20 minutos.
- Catálogo de 10 KPI contrastado con fórmulas de Core y DOC-03; seis hallazgos/preguntas estáticas, pendientes de reproducción y resolución. No son seis incidentes confirmados.
- Modelo conceptual IoT/analytics añadido, pendiente DDL real. C4 PNG y diagrama de despliegue PNG se exportaron en el bloque siguiente.
- 3 escenarios Playwright preparados (acciones MQTT y firma física coordinadas manualmente); sintaxis revisada, no instalados ni ejecutados. El bloqueo IA conversacional, alertas/SCM y evidencia de auditoría requieren validación adicional.
- Manuales requieren capturas actuales, revisión de comandos en ambiente integrado y configuración definitiva HTTPS.
- No marcar ninguno de los 15 entregables como evaluado hasta tener evidencia verificable y aprobación de revisión.

## Avance del tercer bloque (29/12/2026)

- Cuatro exportaciones PNG de arquitectura/despliegue, revisadas visualmente, y generador local reproducible. Ver [arquitectura](../architecture/README.md).
- Revisión estructural automatizada: cuatro BPMN, ocho PNG, seis ADR y enlaces locales revisados; resultado OK. No equivale a la aprobación del modelador ni a pruebas funcionales.
- Preflight local ejecutado sin consultar sistema: Git/Node/npm/Python disponibles, Playwright no instalado y k6/Docker no detectados. Registro npm inaccesible desde esta sesión (DNS); instrucción de instalación en PowerShell normal. Ver [acta](acta-revision-documental.md).

## Actualización de herramientas QA (29/12/2026)

- Playwright 1.66.1 y Chromium 161.0.8219.4 instalados, lockfile y descubrimiento de tres flujos confirmados. Smoke de navegador con HTML local: OK. No se ejecutó ningún flujo del SIG; estado funcional continúa pendiente de integración.
- k6 aún no detectado; instalar herramienta y verificar versión sin ejecutar carga.


- Adenda: k6 2.4.0 instalado y versión comprobada por ruta absoluta; inspección local de configuración QA-04 exitosa. No hay carga ejecutada ni evidencia de 5/25 ventas.


- Actualizacion 29/12/2026 21:20:55 UTC-05:00: QA-04 k6 ejecutado y verificado en backend local Core 34fbf16, PASS funcional 30/5/25, stock final cero, p95 225.26 ms, kardex y facturas verificadas. Evidencias originales y retest en qa/evidence; informe de pruebas sigue parcial por los demas tipos requeridos.


- Actualizacion 29/12/2026 21:44:08 UTC-05:00: QA-01 E2E web PASS (1/3 casos obligatorios, Core 34fbf16 + web d2111b4). Stock 2 -> 1, venta, kardex y factura verificados. QA-02/03 requieren automatizacion y lector fisico. Informe sigue parcial.


- 29/12/2026 21:59:46 UTC-05:00: QA-12 parcial, npm audit de 4 lockfiles completado con evidencia de versiones y resultados; H-08 abierto. Gitleaks/Trivy y escaneo de version integrada pendientes.


- 29/12/2026 22:05:58 UTC-05:00: QA-10 respaldo/restauracion PASS en PostgreSQL/TimescaleDB local, 8/8 etapas, 5/5 comparaciones, 32 tablas/129 filas, limpieza confirmada. Evidencia JSON revisada. Regresion integrada pendiente.


- 2026-12-29 23:09:26 -05:00 : retest independiente Core 159c724 QA-01 Web d2111b4 PASS y QA-04 PASS, 30/5/25 y p95 234.44 ms. Evidencias completas de transacciones demo locales; QA-02/03 pendientes. H-07/H-06 API verificados, QA-12 incluye Gitleaks y Trivy backend (H-08 abierto). Observabilidad, BI, IoT y restore integrado pendientes. No confundir cobertura local con cumplimiento final de guia.


## Actualizacion de integracion - 2026-12-30 12:28:35 -05:00

- Entregables 4, 10 y 12: QA-02 funcional y visual secuencial local PASS; QA-09 transporte/ingesta local PASS. QA-01 y QA-04 PASS en versiones anteriores; regresion integrada pendiente. QA-03 requiere lector fisico real y coordinacion Auto 1. No se declara aprobacion definitiva de los entregables. Ver [estado integrado](estado-integracion-2026-12-30.md) y [detalle IoT](../qa/retest-iot-c6f2361.md).
- Entregable 11: retest H-07 y correlacion OTLP de 201/403 verificados en local, riesgo residual H-08 documentado, visualizacion Grafana pendiente de revision por Ops. Sin nuevos requisitos fuera de guia.


## Regresion integrada QA-01 / QA-04 - 2026-12-30 12:33:05 -05:00

QA-01 Web d2111b4 + Core c6f2361: Playwright 1/1 PASS (3727 ms, 0 retries), lote QR-MCH-WEB-001 stock 50->49, una venta HTTP 201, kardex -1, FACTURADA y factura EMITIDA, 7/7 postcondiciones. QA-04 k6 2.4.0 Core c6f2361: 30 VU/30 intentos, 5 HTTP 201, 25 HTTP 409 por stock insuficiente, cero inesperadas, stock 5->0, cinco ventas FACTURADA, cinco facturas EMITIDA y cinco salidas -1, p95 358.02 ms; retest de lectura 10/10 PASS tras QA-01. Lotes separados, no reset ni repeticion. La comprobacion de ventas en lanzador k6 se limita al lote de concurrencia para admitir otras ventas demo independientes; no se cambian umbrales. No es capacidad de produccion ni comparacion controlada de rendimiento. [QA-01](../qa/evidence/QA-01-web-sale-c6f2361.json), [QA-04 k6](../qa/evidence/k6-concurrencia-0fdb2b82-5acf-4170-a4d9-010dd0b56847.json), [postcondiciones](../qa/evidence/k6-postconditions-0fdb2b82-5acf-4170-a4d9-010dd0b56847.json), [retest](../qa/evidence/k6-readonly-retest-0fdb2b82-5acf-4170-a4d9-010dd0b56847.json). QA-10 integrado preparado, pendiente ejecucion por Kevin; QA-03 requiere lector fisico.


## Retest integrado QA-10 - 2026-12-30 12:37:29 -05:00

QA-10 PASS local integrado c6f2361: 8/8 etapas, 5/5 comparaciones, 36 tablas y 142 filas (public 32/136, iot 4/6: 4 muestras clima y 2 dead letters), tres esquemas, extensiones pgcrypto 1.4 y TimescaleDB 2.32.3. Dump completo 117175 bytes, duracion 20,97 s (local); 7 ventas, 7 facturas, 33 registros auditoria, stock agregado 193, movimientos -7 y una aprobacion pendiente coinciden; fuente estable segun checks, base y archivo temporales eliminados. Advertencia de FK circular continuous_agg no bloqueante en esta corrida, sin desactivar constraints. El esquema analytics existe pero no tiene tablas en esta captura; no se certifica restauracion de datos ETL ni recuperacion de toda la infraestructura. No es RTO/RPO productivo. [Evidencia](../qa/evidence/QA-10-local-restore-dbeb70288d5648fcb3105b71b0d16df7.json). QA-03 pendiente de lector fisico; BI se conserva pendiente de evidencia segun alcance de su responsable.


## Corte de revisión de los 15 entregables — 2026-12-30 12:44:40 -05:00

Referencia DOC-04 pp. 6–7 y DOC-01 p. 9; Día 3 del cronograma. Candidato integrado c6f2361, evidencia local, no versión final desplegada. Esta tabla distingue avance propio de aceptación grupal; no es una puntuación del docente.

| N.º | Entregable | Avance comprobable | Qué falta para aceptación | Responsable de cierre |
|---|---|---|---|---|
| 1 | Repositorio | Rama docs/qa-kevin publicada b1c95c2 | Revisión PR, historial, CODEOWNERS y tag final | Líder/todos |
| 2 | Web + móvil | Web local QA-01/02 PASS | HTTPS, APK conectado y recepción/QR; H-02 visual | Dev 2/Ops |
| 3 | Backend/API | Core integrado healthy, API y contrato existentes | Despliegue definitivo, Swagger en URL final | Dev 1/Ops |
| 4 | Broker/dispositivos | EMQX 5.8.4, MQTTS, ACL/QoS/LWT, sensor simulado | Lector físico y deberes de puerta/tolva | Auto 1 |
| 5 | DER/diccionario | 31 modelos public, DDL IoT versionado, índices y reportes EXPLAIN previos | Confirmar SQL/ETL analytics e índices finales con responsables | QA/Dev 1/Auto 2 |
| 6 | C4 | Tres niveles y PNG disponibles | Contrastar estado de servicios/versión final | QA |
| 7 | Despliegue | Diagrama preliminar, puertos y red QA comprobados | Cloud HTTPS y diagrama final | QA/Ops |
| 8 | BPMN | Cuatro modelos y matriz, validación sin errores Bizagi | Revisión funcional conjunta | QA |
| 9 | BI/KPI | Catálogo 10, tablero Core 10/10 visible | Metabase 3 drill-downs, predicción MAE/RMSE/MAPE, fórmulas y H-02 | Auto 2/QA |
| 10 | Informe IoT | Informe, MQTT/ingesta y cuarentena local | Foto/log lector físico y reglas restantes | QA/Auto 1 |
| 11 | Arquitectura, seguridad, IA y OTel | 6 ADR, riesgos, RBAC/SoD, Trivy mitigado, correlación OTLP local | Evidencia IA/costo/inyección, degradación y paneles definitivos | QA/Auto 2 |
| 12 | Pruebas | QA-01/02/04/09/10 local PASS; resultados unit/int del equipo, incidentes y negativas Core | QA-03 firma real, negativa IA, evidencia final de otros equipos, restore Ops | QA/todos |
| 13 | Manual instalación | Anexo local y restore probado | Cloud, lector y procedimiento Ops final | QA/Ops/Auto 1 |
| 14 | Manual ejecutivo | Capturas reales tablero, lote, gemelo, certificado/rechazo | Móvil, Metabase, IA y firma real | QA/Dev 2/Auto 1/2 |
| 15 | Defensa | Guion 20 min y evidencia inicial | Presentación/ensayo cronometrado, demo final | Todos |

Prioridad: completar documentación que depende de QA sin esperar todo el equipo. No exigir cambios de tecnología, no etiquetar observaciones como bloqueantes sin acuerdo. La ausencia de tablas analytics en c6f2361 es una dependencia de avance, no un incidente nuevo. No declarar 15/15 hasta comprobar todos los criterios.


## Actualizacion C4 y despliegue (entregables 6 y 7) - 2026-12-30 15:56:09 -0500

C4 niveles 1-3 y despliegue actualizados a c6f2361 en Markdown/Mermaid y cuatro PNG regenerados. Se distingue codigo identificado, evidencia QA local (Web, Core, EMQX, ingesta, PostgreSQL y OTel Core) y objetivo pendiente (APK, hardware, BI/IA, Cloud HTTPS). [Arquitectura](../architecture/README.md). Entregable 6 documental disponible para revision; 7 local documentado y final pendiente de Ops/lider. Sin nuevas exigencias ni cambios a otros equipos.


## Auditoria de cierre documental - 2026-12-30 16:00:30 -0500

Se cotejo DOC-04 pp. 2-7 (estructura, insumos, BPMN, ADR, manuales, nueve pruebas y defensa). Se consolido [indice de nueve tipos de pruebas](../qa/evidence/README.md) y [guion de defensa/ensayo](guion-defensa.md). No declarar 15/15: entregables 6 y 8 disponen de artefactos para revision; 5, 7, 10-14 dependen parcialmente de evidencia final; 15 tiene guion, no ensayo; 1-4 y 9 son entregas grupales. Restan QA-03 fisico, QA-08 conversacional, evidencia de otros responsables (segun plazos DOC-04), validacion final y ensayo. La prueba local QA-10 no reemplaza scripts Ops. El registro de incidentes no debe contabilizar hipotesis como bugs confirmados. No introducir nuevos criterios ni repetir pruebas de mutacion sin cambios y fixtures nuevos.


## Informe de incidentes y arquitectura consolidado - 2026-12-30 16:03:33 -0500

[Incidentes](../reports/incidentes.md): cuatro comportamientos diferenciados reproducidos (H-02, H-07, KPI-06 y observacion Grafana) con evidencia, causa y retest/cierre local cuando existe correccion; H-08 se mantiene como hallazgo de seguridad, no bug explotado. [Arquitectura/seguridad/OTel](../reports/arquitectura-seguridad-otel.md) y [gobernanza IA](../reports/gobernanza-ia.md) distinguen controles comprobados y pendientes de equipo. No se declara aceptacion final de 11/12 ni una nueva ejecucion. Documentacion revisable adelantada respecto a 01/01.


## Preparacion final de lo que depende de QA - 2026-12-30 16:17:32 -0500

Sin cambios de funcionalidades ajenas y con material documental publicado 8bf2de4, se prepara retest de los dos escenarios conjuntos: QA-02 completa aserciones de rechazo/stock y QA-03 verifica OC vinculada y firma. Sintaxis y listado de tres casos verificados, no hay ejecucion adicional. [Detalle](../qa/e2e-playwright/README.md). No se completa la cuota de tres E2E funcionales hasta que las pruebas restantes se ejecuten en ambiente autorizado. Se requiere coordinacion real Auto 1/Dev 2/Auto 2 para cerrar versiones finales.
