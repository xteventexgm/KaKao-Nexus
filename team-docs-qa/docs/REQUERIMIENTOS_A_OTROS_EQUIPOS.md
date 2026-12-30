# Requerimientos y dependencias del Equipo 3 — Arquitectura, Documentación, BPMN y QA

**Responsable:** Kevin Joel Román Cabrera (Equipo 3)  
**Fecha y hora de emisión:** 2026-12-29 20:49:36 -05:00 (America/Guayaquil)  
**Versión:** 1.0  
**Rama:** `docs/qa-kevin`  
**Entrega:** 06/01/2027; objetivo interno QA: 04/01/2027, 18:00, condicionado a disponibilidad del sistema.

## 1. Integración y control de versiones

El líder revisa cada rama localmente y decide su incorporación a main. Equipo 3 no modifica código de otros equipos ni hace merge a main. Cada cambio debe comunicarse indicando rama, SHA, fecha/hora, archivos afectados, cambios de contrato y pasos para reproducir. Referencias revisadas: Core `feat/core-frontend-proposals` (`34fbf16`), Ops `feat/ai-bi-ops-cortex` (`6f9b28b`), main `d2111b4`. Core comunicó una actualización; confirmar SHA de cambios posteriores. Las correcciones reportadas no se consideran verificadas hasta realizar retest QA.

## 2. Solicitudes y criterios de aceptación

P0: bloquea pruebas críticas/aceptación. P1: necesaria para evidencia o cierre documental. Los pendientes no son bugs confirmados.

| ID | Prioridad | Responsable sugerido | Requerimiento de Docs/QA | Criterio de aceptación / evidencia | Estado inicial |
|---|---|---|---|---|---|
| REQ-QA-01 | P0 | Líder / Core / Ops | Versión candidata y ambiente de pruebas local/LAN/VPN; URLs API, web y APK | SHA, procedimiento de arranque, health live/ready OK, acceso autorizado, fecha de disponibilidad | Pendiente |
| REQ-QA-02 | P0 | Core | Usuarios demo por rol/sede, fixtures reiniciables, OpenAPI, migraciones y seed | Login confirmado; lote de cinco unidades, OC crítica y lote en cuarentena identificables; credenciales por canal privado, no Git | Pendiente |
| REQ-QA-03 | P0 | Core / BI / Web | H-01–H-03: KPI-03, KPI-08 y datos ausentes | Fórmula, unidad, período, fuente y denominador acordados; fixture conocido; UI distingue hasData=false; retest | Correcciones reportadas; retest pendiente |
| REQ-QA-04 | P0 | Core / Web / Móvil | H-04: aislamiento de sede, RBAC y SoD | Acceso ajeno rechazado sin fuga, control positivo, bloqueo de autoaprobación y evidencia auditable | Corrección reportada; retest pendiente |
| REQ-QA-05 | P0 | Core / Web / Móvil / líder | H-05: política REQUIRE_RECEPTION_DOCUMENT para demo | Decidir si es obligatorio; recepción con documento y SHA-256; caso sin evidencia conforme a política; auditoría | Decisión pendiente; flag false por defecto |
| REQ-QA-06 | P0 | Core / Web / Móvil / IoT | H-06: liberación de cuarentena | Solicitud request-release, rol/sede, separación de funciones, firma según política, transición y auditoría | Implementación reportada; E2E pendiente |
| REQ-QA-07 | P0 | Web / Móvil | Flujos venta, kardex, OC > USD 2.000, QR, alertas, documentos y APK | URL/build y pasos vigentes; verificar web y móvil; informar estado de registro y push | Pendiente |
| REQ-QA-08 | P0 | IoT / Biometría | Contratos MQTT, telemetría, excursión térmica, deduplicación, bio-01 y firma | Payload sanitizado, fecha/hora, cuarentena y bloqueo, firma física autorizada, auditoría; distinguir simulación de hardware | Pendiente |
| REQ-QA-09 | P0 | Core / Ops | Integrar Docker en kakao-nexus-net, dependencias y puertos | Compose integrado u override, sin duplicar BD/volúmenes/puertos; health checks y arranque reproducible; mantener Compose dev aislado | Pendiente |
| REQ-QA-10 | P1 | Core / Ops | Trazas, métricas y logs correlacionados vía OpenTelemetry | Configurar endpoint efectivo del Collector; evidencias Tempo, Prometheus, Loki y Grafana con servicio y trace_id; acordar mecanismo de métricas (OTLP o scrape directo /metrics, sin duplicar series), logs OTLP o alternativa acordada | Trazas implementadas en código; integración y señales restantes pendientes |
| REQ-QA-11 | P1 | BI / Ops | ETL, analytics.*, dashboards, diez KPI y métrica predictiva | DDL/diccionario, cálculo/fuente, captura Metabase y reconciliación con datos transaccionales | Pendiente |
| REQ-QA-12 | P1 | IA / Ops / Core | Servicio IA, contratos, fuentes, autorización y degradación | Respuesta con fuentes, respeto rol/sede, consulta ajena bloqueada y fallback medible; sin credenciales administrativas ni biometría | Pendiente |
| REQ-QA-13 | P0 | Core / Ops | Ambiente de carga aislado y fixture reiniciable | Autorizar k6: 30 intentos independientes sobre lote de cinco unidades, 5 ventas exitosas, 25 conflictos y stock final cero; métricas y consulta posterior. No producción | Pendiente |
| REQ-QA-14 | P1 | Ops | Backup/restore, despliegue y seguridad | Restore en BD temporal, evidencia antes/después, CI, escaneos de dependencias/secretos/contenedores y HTTPS de demo si aplica | Pendiente |
| REQ-QA-15 | P1 | Todos | Documentar cambios y resultados reproducibles | Fecha/hora/zona, rama, SHA, precondiciones, pasos, esperado/observado, evidencia sanitizada y responsable | Actualización continua |

## 3. Entregables y compromisos del Equipo 3

- Cuatro BPMN AS-IS/TO-BE y PNG; validación global exitosa en Bizagi el 29/12/2026 (sin errores, advertencias ni sugerencias); cotejo funcional aún pendiente.
- C4, despliegue, ADR, DER/diccionario, catálogo KPI, informes IoT/seguridad/IA, manuales y defensa: revisar contra versión integrada.
- Plan y scripts Playwright, k6, negativos; ejecutar pruebas autorizadas, documentar resultados reales, incidencias y retests.
- Consulte [seguimiento backend](../reports/revision-backend-2026-12-29.md), [incidentes](../reports/incidentes.md), [plan QA](../qa/plan-pruebas.md), [rúbrica](../planning/control-rubrica.md) y [validación BPMN](../bpmn/validacion-modelos.md).

## 4. Historial de comunicaciones y respuestas

| Fecha y hora (UTC-05:00) | Versión / responsable | Cambio o comunicación | Estado |
|---|---|---|---|
| 2026-12-29 20:49:36 -05:00 | v1.0 / Equipo 3 | Emisión de requerimientos; líder indicó revisión local de ramas antes de integrar a main; Core informó actualización; SHA posterior a 34fbf16 por confirmar | Retests no ejecutados |

Para responder: añadir fila con fecha/hora/zona, ID REQ-QA, equipo, rama/SHA, solución o evidencia y estado (recibido / en curso / corregido reportado / verificado QA / bloqueado). Conservar historial; si cambia el criterio, indicar versión y motivo. No publicar claves, contraseñas, JWT, datos privados, plantillas/imágenes de huella o dumps reales.

## Actualizacion QA - 29/12/2026 21:14:13 (UTC-05:00)

Backend local 34fbf16: 15/15 smoke y 4/4 negativas HTTP PASS. Auditoria 8/8 rechazos registrados; 5 traceId=unknown. Se abre H-07 en [registro de incidentes](../reports/incidentes.md). Core/Ops: confirmar y corregir generacion de trace ID antes de guards para correlacionar 403, auditoria y OTel; informar commit para retest. No es fallo de RBAC/SoD. No se requiere fusionar nuestra rama con cambios de Core para hacer esta verificacion local.


## Actualizacion QA - 29/12/2026 21:31:32 UTC-05:00

Frontend (Dev 2) / BI: H-02 reproducido en web d2111b4 + backend 34fbf16; los KPI-05/09/10 indican hasData=false, denominator=0 en API pero UI muestra 0 % AMBAR sin "Sin datos". Ajustar renderizado para distinguir ausencia de muestras de medicion real; confirmar criterio con BI, informar commit de correccion para retest. Ver [registro](../reports/incidentes.md).

QA-04 k6 PASS funcional local (5 de 30 ventas, 25 conflictos de stock, stock 0, p95 225.26 ms, cinco movimientos y facturas). Solicitar fixture independiente de venta web (lote disponible y stock >=1, cliente de misma sede) para QA-01 en version integrada. No reutilizar lote agotado ni resetear evidencias. Smoke web: 4/4 PASS; E2E completos pendientes.


## Actualizacion QA - 29/12/2026 21:44:08 (UTC-05:00)

QA-01 PASS: venta desde la web, stock 2 -> 1, kardex -1, factura EMITIDA, Playwright 1/1 (4954 ms). Core 34fbf16 / web d2111b4. No se requiere correccion de este flujo en la version probada; repetir tras integrar.

H-05 (Core, Frontend movil y lider): fixture de recepcion SIMULADA sin foto aceptado HTTP 201 en el entorno local. Acordar politica REQUIRE_RECEPTION_DOCUMENT=true en entrega si es obligatoria la evidencia fotografica; compartir version y fixture con documento valido para retest. No afirmar que se valido foto real.

Pendientes de comunicacion: H-02 (Frontend/BI, mostrar "Sin datos" cuando hasData=false), H-07 (Core/Ops, trace ID unico antes de guards), H-05 (politica documento). Para QA-02/03, Auto 1/Lider: confirmar broker MQTT, salida de eventos y terminal bio-01 fisica, disponibilidad para pruebas coordinadas y commit de integracion. No simular los disparadores y reportarlos como reales.


## Actualizacion QA - 29/12/2026 21:59:46 (UTC-05:00)

H-07, fixtures, deduplicacion, Compose y OTel: el responsable Core informa que trabaja en las correcciones (captura comunicada por Kevin), aun sin SHA de entrega ni retest; estado EN CURSO, no cerrar.

QA-12 / H-08: npm audit sobre versiones actuales detecta backend 34fbf16 10 altas de produccion, web d2111b4 1 alta de produccion y 2 criticas de desarrollo (vitest/tinypool), movil d2111b4 6 altas de produccion; QA Playwright 0. [Detalle](../qa/security/README.md). Core, Dev2 y Ops: analizar advisories, remediar de forma compatible (no aplicar actualizaciones mayores automaticamente), acordar excepciones justificadas si corresponde y compartir SHA para retest. Esto es deteccion de dependencias afectadas, no explotacion demostrada. Solicitar a Ops salida Gitleaks/Trivy en SHA candidato; no disponibles localmente.

## Recepcion Core Dev 1 - 2026-12-29 22:12:15 -05:00

| Fecha/hora (UTC-05) | Rama / SHA | Respuesta del responsable | Estado QA |
|---|---|---|---|
| 2026-12-29 22:03:44 -05:00 | feat/core-frontend-proposals / 159c724d1f1d2af3692e16bf08e9cd09e3885a74 | H-07, REQ-QA-02..06, 09, 10, 13, 15: middleware X-Trace-Id antes de guards, CORS desarrollo, fixtures web/cuarentena y reset, deduplicacion IoT, compose Ops, OTLP trazas/metricas/logs; Core reporta build OK, Jest 23/23, Supertest 8/8, Docker 4/4 healthy | Corregido reportado por Core, retest independiente pendiente |

Fuente: team-core/backend/docs/PROPUESTAS_A_OTROS_EQUIPOS.md, seccion 7 de la referencia indicada (fecha de commit Git: 22:04:42 -05:00). QA descargo y reviso el commit sin mezclar ramas; cambios limitados al backend. Ver [plan de retest](../qa/retest-core-159c724.md). H-02 visual corresponde a Dev 2 / BI; H-05 requiere decision de politica de evidencia del lider y flujo movil/web; H-08 no se declara corregido. No cerrar integracion MQTT, biometria fisica ni OTel con pruebas aisladas.


## Respuesta QA independiente - 2026-12-29 22:24:02 -05:00

Backend 159c724: H-07 corregido y verificado QA (8/8 rechazos con trazabilidad exacta), CORS 4/4, smoke 15/15. [Evidencia y pendientes](../qa/retest-core-159c724.md). No hay nuevas incidencias en estos casos. H-02 visual Dev 2/BI, H-05 politica de evidencia y H-08 tratamiento de dependencias continúan abiertos; integracion Ops/IoT pendiente.


## QA - respuesta y solicitud de seguridad - 2026-12-29 22:39:31 -05:00

H-06 / REQ-QA-06: ciclo API local 159c724 12/12 PASS, stock 25 conservado. Pendiente UI/movil y biometria fisica. Fixture web 50 y concurrencia 5 verificados intactos.

H-08 / REQ-QA-14: Trivy imagen backend 159c724, 1 critica/119 altas en 512 registros. Solicitar a Core revisar seis altas en dependencias propias (OpenTelemetry, deepmerge-ts, effect) y junto con Ops base Debian/npm global (1 critica y 90 altas Debian, 23 altas npm); valorar versiones compatibles, aplicabilidad y excepciones justificadas. Entregar commit, nueva imagen identificada por digest, retest migracion/seed, OTLP, regresion y nuevo reporte. No aplicar cambios forzados ni atribuir explotacion sin evidencia. [Detalle de seguridad](../qa/security/README.md).


## Respuesta a Auto 2 / Ops - 2026-12-29 22:57:17 -05:00

Recibido feat/ai-bi-ops-cortex 42d6b924be87c7f3c1543c6ecfca9fbf1ce9eee1, fecha commit 2026-12-29 22:35:42 -05, leido PENDIENTES_Y_DEPENDENCIAS.md. Ops reporta configuracion alineada con Core 159c724 y QA 82b4830; no se ha ejecutado integracion.

Equipo 3: BPMN AS-IS/TO-BE y C4 listos en docs/qa-kevin para revision e integracion por lider. QA ha avanzado hasta 0cd1a55 (15/15 smoke, H07 8/8, CORS 4/4, H06 12/12, Gitleaks 0, Trivy H08 abierto, QA10 restore aislado PASS). No requiere repetir QA desde cero. Catalogo 10 KPI actualizado para BI en [catalogo-kpi.md](../data-model/catalogo-kpi.md); metas comprobadas contra codigo, diferencias de negocio a aprobar (KPI01/03/04/05/06/08/09/10 y periodo); evidencia API de KPI01 y KPI06. Auto 2 puede avanzar con vistas de reconciliacion, no congelar formulas definitivas aun. Solicitar a lider/Core/BI confirmar criterios y responder H05 politica evidencia.

REQ-QA-09/10: proponer sesion conjunta con Auto 2 usando stack integrado autorizado, refs Core 159c724 + Ops 42d6b92 o sucesores, sin alterar nuestros dos stacks locales. [Protocolo](../qa/retest-ops-42d6b92.md). QA-10 restore integrado sigue pendiente; Auto 1 aporta telemetria/huella y dados IoT; Auto 2 aporta ETL/DDL BI y Metabase. Requerir URL/puertos y ventana de pruebas, usuarios demo, fixtures, logs y evidencias sanitizadas. Lider decide merge a main; QA no fusiona ramas ajenas.


## Regresion QA - 2026-12-29 23:09:26 -05:00

Core 159c724, QA-04 PASS 30/5/25 y QA-01 Web d2111b4 PASS con fixture QR-MCH-WEB-001 50->49. Se cumplieron los criterios de las fixtures solicitadas REQ-QA-02/13 en este ambiente local. No hay nueva correccion requerida para esos dos casos. No reutilizar fixtures sin autorizacion; verificar en version final integrada. [Informe y evidencias](../reports/informe-pruebas.md).

## Actualización QA integrada — 2026-12-30 11:22:56 -05:00

Base main c6f2361 (Core 11ad161, Ops e IoT integrados). Core: H-08 retest de mitigacion Trivy 512->16 registros, 1->0 criticos, 119->3 altos (un CVE de BusyBox en tres paquetes); riesgo residual para acuerdo del lider, no exigir nueva migracion. KPI-01 sin ventas PASS; KPI-06 excluye liberacion de cuarentena PASS; H-06 12/12 y H-07 403 PASS en entorno local. Venta API 201 facturada y correlacionada Tempo/Loki. No hay peticion adicional a Dev 1 por estos casos.

Ops (Auto 2): consulta de paneles Grafana muestra tres paneles sin series de contador interno OTEL por sufijo `_total`; nombres reales `otelcol_receiver_accepted_spans`, `otelcol_receiver_accepted_log_records`, `otelcol_exporter_sent_spans` (sin sufijo), con datos al consultar variantes. Revisar tambien paneles con fallback a cero. Ajuste de consultas propuesto, sin cambio de infraestructura. [Evidencia](../qa/evidence/retest-grafana-c6f2361.json). RPS y p95 tienen series; logs y trazas de venta 201 y 403 verificadas. Resto de dependencias mantiene prioridad academica; Auto 1: coordinar MQTT/lector fisico, sin simular firma como evidencia real.

## Corte de dependencias para cierre y revision del lider - 2026-12-30 16:09:37 -0500

Referencia remota docs/qa-kevin 8bf2de4, main c6f2361, Core 11ad161, IoT b717d8d, Ops 1f5db07. Ocho ramas sin cambios respecto al corte anterior; PR #3 integrado con versiones anteriores, no hay PR abierto. QA-01/02/04/09/10 local cubiertos; no repetirlos desde cero. El actual paquete publicado esta listo para revision documental; al comparar cambios desde ancestro comun no hay archivos modificados simultaneamente por main y la rama Docs/QA (esto no reemplaza el check de un PR).

| Responsable | Insumo necesario para cerrar segun guias | Momento / respuesta minima |
|---|---|---|
| Lider | Revisar paquete 8bf2de4 y coordinar nuevo PR a main; aprobar politica recepcion H-05, catalogo KPI con BI, version y ambiente final. | Confirmar decisiones y programar pruebas; no merge unilateral de QA. |
| Dev 1 | Confirmar version final de OpenAPI/Prisma, matriz RBAC y planes EXPLAIN (evidencia actual existente); apoyar OC critica y politica foto. | Solo informar cambios respecto a 11ad161 y fixture/flujo para demo. H-07, KPI-01/06 y H-06 API ya retesteados; seguridad backend mitigada, no exigir migracion. |
| Dev 2 | APK ejecutable conectado al candidato, QR/recepcion con foto y flujo movil, evidencia de UI; confirmar H-02 ya comunicado (sin datos) y estado de hallazgos de dependencias Web/Movil. | Facilitar build, URL, commit, prueba o pendiente. No pedir nueva funcionalidad fuera de DOC-04. |
| Auto 1 | Coordinar QA-03 con lector real bio-01, OC >2000, SoD, evidencia de firma y tres fallos; logs/fotos autorizados, pruebas restantes de puerta/tolva. | Segun entrega oficial de hardware e IoT. QA-02 sensor simulado y QA-09 local ya ejecutados. |
| Auto 2 | DDL/ETL analytics, Metabase con 3 drill-downs y catalogo 10 KPI; ML MAE/RMSE/MAPE; IA con fuentes/uso y prueba QA-08 negativa; Grafana/OTel, backup/restore Ops y HTTPS final. | Respetar fechas de DOC-04; compartir commits y evidencias a medida que queden listos, no exigir todo hoy. Ver propuesta KPI en [catalogo](../data-model/catalogo-kpi.md). |

Se leera nuevamente PENDIENTES_Y_DEPENDENCIAS.md de Auto 2 cuando cambie su rama. QA ya entrego TO-BE, C4, catalogo versionado, retest Trivy y correlacion local Core. Lo pendiente de definiciones KPI se propone para acuerdo con lider/BI, no se ordenan cambios de tecnologia. Ensayo y retests de version final se coordinan con los cinco integrantes. Evidencias con fecha, hora, rama/commit y sin credenciales; no asumir comunicacion enviada hasta confirmacion de Kevin.


## Comunicacion confirmada y avance QA propio - 2026-12-30 16:17:32 -0500

Kevin confirma que envio al grupo el aviso de disponibilidad de la rama 8bf2de4 y las dependencias restantes. No se han recibido respuestas nuevas en esta revision; esperar commits/evidencias y no reiterar solicitudes ya comunicadas. QA prepara las aserciones del test del lector fisico y de la excursión (sin ejecutar), y mantiene catalogo propuesto sujeto a aprobacion lider/BI. Para el próximo retest coordinado se necesita solo confirmacion de fixture/usuario/fecha y commit/version; no pedir cambio de tecnologia ni duplicar trabajo.
