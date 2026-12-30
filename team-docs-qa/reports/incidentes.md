# Registro vivo de hallazgos e incidentes QA

**Corte:** 29/12/2026. DOC-04 exige 4–6 bugs reales con causa raíz, commit de corrección y retest. Los siguientes son hallazgos de inspección estática; no equivalen a incidentes reproducidos en ejecución. No se atribuye causa a una persona.

| ID | Hallazgo y referencia (baseline d2111b42) | Severidad preliminar | Verificación / criterio de cierre | Responsable sugerido | Estado |
|---|---|---|---|---|---|
| H-01 | KPI-03 devuelve siempre 98.8 y VERDE en dashboard.service.ts, sin cálculo de exactitud | Alta (integridad gerencial) | Cambiar conteo físico de fixture, observar valor anterior/posterior; calcular con fuente acordada o indicar sin datos | Dev 1 / Auto 2 | Código observado; ejecución pendiente |
| H-02 | KPI-09 devuelve 100 incluso cuando no hay telemetría o falla la lectura; KPI-05 y 10 dan 100 sin registros | Alta (falsa señal de cumplimiento) | Fixture vacío/fallo controlado: distinguir sin datos de valor válido; evidenciar denominador | Dev 1 / Auto 2 | Código observado; ejecución pendiente |
| H-03 | KPI-08 divide coste monetario por cantidad de stock; unidad x puede no corresponder a rotación contable | Media | Acordar período y valor promedio de inventario; comparar cálculo con datos conocidos | Auto 2 / Dev 1 | Validación funcional y definición pendiente |
| H-04 | QR/Kardex ERP no pasan actor ni alcance directamente al servicio | Alta potencial | Usuario sede UIO intenta QR/kardex MCH; solo 403/404 permitido sin datos ni fuga por respuesta. Revisar guards | Dev 1 | Hipótesis de cobertura; no es vulnerabilidad confirmada |
| H-05 | Recepción permite documentId opcional pese al requisito foto SHA-256 | Media potencial | Intentar recepción sin documento en flujo demo; acordar si política exige evidencia y validar bloqueo | Dev 1 / Dev 2 | Pregunta de requisito |
| H-06 | Liberación de cuarentena: servicio tiene acción, ruta de solicitud explícita no localizada | Media potencial | Confirmar mecanismo de creación, actor, SoD y firma; ejecutar ciclo real | Dev 1 / Auto 1 | Pregunta de integración |

Fuentes: `team-core/backend/src/modules/iot-bridge/dashboard.service.ts`; módulos ERP, SCM y approvals; DOC-03/04. Para cualquier discrepancia registrar fecha, versión, precondición, pasos, esperado, observado, evidencia, severidad revisada, causa raíz confirmada, responsable, commit fix y retest. No marcar PASS sin ejecución ni contabilizar hipótesis como bugs confirmados.

## Incidentes reproducidos en ambiente integrado (registro inicial del 29/12; ver actualizaciones y matriz vigente al final)
Aún no hay registros reejecutados por QA. Crear entradas únicamente al observarlos, enlazando evidencia. No eliminar hallazgos descartados; indicar razón, versión y evidencia de descarte.


## Actualización recibida de Core — 29/12/2026

Se verificó la existencia de la rama de actualización `feat/core-frontend-proposals` (commit `34fbf16`). El equipo Core reporta ajustes a H-01–H-06. H-05 requiere además una decisión de política de evidencia. No se cierran los hallazgos: todos requieren retest independiente; se conserva el baseline histórico de la tabla. Véase [matriz de respuesta y retest](revision-backend-2026-12-29.md).


## Retest parcial independiente de API — 29/12/2026 21:05:55 UTC-05:00

[15 comprobaciones PASS, 0 FAIL](../qa/evidence/smoke-backend-2026-12-29.json), versión 34fbf16. H-04: QR/kardex propios 200 y cruzados 403; falta auditoría y revisión de recursos multisede. H-02: KPI-09 PASS sin muestras, otros KPI sin datos observados; falta probar casos poblados y frontend. H-01/H-03: únicamente valores observados; no cerrar. H-05/H-06 pendientes. El bloqueo del puerto PostgreSQL fue resuelto localmente y no se contabiliza como bug de negocio.


## Incidencia reproducida H-07 - 29/12/2026 21:14:13 (UTC-05:00)

- Titulo: identificador de traza desconocido en rechazos tempranos por guards.
- Version: Core 34fbf16dbd44eddd1c26395abf89669e78ef8ccc; entorno Docker QA local, fixtures demo.
- Pasos: ejecutar smoke y negativa autenticados, solicitar dashboard/AI tools de otra sede o intentar escribir como auditor; consultar GET /api/v1/audit/logs?action=ACCESS_DENIED como auditor.
- Esperado: 403 y evento ACCESS_DENIED con identificador unico correlacionable por cada solicitud.
- Observado: 8/8 eventos presentes; 5 con traceId=unknown y sin cabecera x-trace-id en sus respuestas, 3 con identificador presente (QR, kardex y SoD). No se observo acceso indebido.
- Severidad propuesta: media, afecta trazabilidad y diagnostico; no implica fuga de datos.
- Causa probable por inspeccion: AllExceptionsFilter usa req.traceId, cabecera entrante o unknown; el flujo de guards puede rechazar antes de asignar la traza. Core debe confirmar orden del middleware/interceptor y guards.
- Solicitud a Core/Ops: generar/propagar un ID unico antes de guards, incluirlo en respuesta de error y evento ACCESS_DENIED, sin secretos; correlacionarlo con OTel.
- Evidencia: [auditoria](../qa/evidence/audit-access-denied-2026-12-29.json), [negativa](../qa/evidence/negative-auth-b659d8e7-3bc1-4c7a-b9dd-001b18ab5f47.json).
- Estado: ABIERTO. Commit de correccion y retest pendientes. Criterio: rechazos conservan 403, cada evento tiene ID unico y coincide con respuesta; validar integracion OTel despues.

H-04: el criterio de QR/kardex de sede propia (200) y ajena (403) con auditoria queda satisfecho en 34fbf16 para estos recursos. No cerrar globalmente hasta regresion de version integrada.


## Nota de control de calidad del propio comprobador - 29/12/2026 21:20:55 UTC-05:00

En QA-04 la asercion original exigia cinco ventas CONFIRMADA; la facturacion asincrona ya habia avanzado las cinco a FACTURADA. El backend produjo 5/25 y stock cero. El retest de solo lectura confirmo cinco facturas EMITIDA y las otras postcondiciones (10/10 PASS). Se corrige el comprobador y se conservan los resultados originales. No se contabiliza como bug de negocio de Core ni como incidencia H-07; es una correccion de instrumentacion QA. Ver informe QA-04.


## H-02 - Retest de interfaz reproducido, 29/12/2026 21:31:32 UTC-05:00

Web d2111b4 + backend 34fbf16, entorno local. Entrar con gerente demo MCH y abrir Centro Gerencial. API HTTP 200: KPI-05, KPI-09, KPI-10 con hasData=false, denominator=0, value=0, status AMBAR. Esperado: distinguir "Sin datos" de 0 % medido; observado: las tres tarjetas presentan 0 % y AMBAR sin indicacion de ausencia de muestras. Inspeccion: dashboard-view.tsx pinta value/status sin usar hasData. Correccion solicitada a Frontend: presentar estado explicito sin datos, no interpretar el valor sentinela como medicion; confirmar comportamiento con BI y distinguir de un cero valido. Severidad preliminar media/alta por interpretacion gerencial. Evidencia [JSON](../qa/evidence/web-smoke-2026-12-29.json) y [PNG](../qa/evidence/web-smoke-2026-12-29-kpis.png). El backend pasa el criterio de ausencia de muestras observado; H-02 permanece abierto por interfaz. Commit correctivo y retest pendientes.


## H-05 - Comportamiento observado en fixture QA-01, 29/12/2026 21:43:27 UTC-05:00

Core 34fbf16 local, recepcion simulada de OC demo de USD 2, sin documentId: HTTP 201, RECIBIDA_TOTAL, stock de lote nuevo 2. [Evidencia](../qa/evidence/web-sale-fixture-13f6f19d-2540-411e-a2e5-558fbbb8618f.json). Confirma que la configuracion local admite recepcion sin foto; no es una recepcion fisica ni necesariamente bug (regla configurable). Solicitar al lider/Core confirmacion de politica, activar REQUIRE_RECEPTION_DOCUMENT si la guia exige foto obligatoria y verificar rechazo sin evidencia y recepcion con documento valido. H-05 sigue abierto por decision de requisito.


## H-08 - Dependencias con alertas de seguridad, 29/12/2026 21:58:43 UTC-05:00

Deteccion automatica npm audit, no explotacion: backend 34fbf16 tiene 10 dependencias altas en produccion; web d2111b4 tiene 1 alta en produccion y 2 criticas solo en conjunto completo (vitest/tinypool); movil d2111b4 tiene 6 altas en produccion. Ver [reporte](../qa/evidence/npm-audit-2026-12-29.json). Prioridad alta para clasificar advisories de runtime y herramientas criticas de desarrollo; no afirmar explotabilidad sin analisis de alcance. Core/Dev2/Ops: revisar paquetes afectados, remediacion compatible o excepcion justificada, informar commit y volver a ejecutar auditoria + regresion. No hubo modificaciones de dependencias. Estado ABIERTO, commit correctivo y retest pendientes.


## Retest H-07 - 2026-12-29 22:24:02 -05:00

Core 159c724: CERRADO PARA BACKEND LOCAL, 8/8 rechazos HTTP 403 con X-Trace-Id valido y unico, body.trace_id igual y 8/8 eventos ACCESS_DENIED correlacionados univocamente; solicitud SoD sigue pendiente. CORS desarrollo 4/4 PASS. [Evidencia](../qa/evidence/retest-h07-159c724.json). No se valida aun correlacion con Tempo/Loki ni se cierra H-04 global. H-02, H-05, H-08 continúan abiertos.


## H-08 ampliacion - 2026-12-29 22:39:31 -05:00

Trivy 0.77.0 sobre imagen backend 159c724 reporta 512 registros (1 critica, 119 altas, 199 medias, 181 bajas, 12 desconocidas). Critica y 90 altas en Debian; 29 altas en Node (6 aplicacion, 23 npm global). No representan 512 CVE unicos ni pruebas de explotacion. Core y Ops: clasificar aplicabilidad, revisar zlib1g CVE-2023-45853, base/npm, dependencias de aplicacion y justificar excepciones; reconstruir y reescanear. [Detalle](../qa/security/README.md). No se modificaron dependencias ni Dockerfile. H-08 abierto.

## H-06 retest - 2026-12-29 22:39:31 -05:00

API backend local 159c724: 12/12 PASS (fixture cuarentena 25, solicitud pendiente, autoaprobacion 403 con auditoria, gerente general aprueba, lote DISPONIBLE con 25, fixtures web 50 y concurrencia 5 sin cambios). [Evidencia](../qa/evidence/retest-h06-159c724.json). Cierre del ciclo API local; interfaz web/movil y firma biometrica fisica pendientes. No se hizo reset ni se altero entorno 34fbf16.


## H-02 ampliacion y KPI06 - 2026-12-29 22:57:17 -05:00

API Core 159c724, SEDE-MCH tras H-06, 200: KPI01 value=0, hasData=false, denominator=0, status=ROJO, ausencia de note; contradice descripcion general §7.4 (AMBAR con nota sin datos). Solicitar a Core/lider aclarar y mantener UI Sin datos. KPI06 incluye una aprobacion de liberacion de cuarentena (denominator=1) aunque ninguna OC fue decidida; el codigo no filtra approvalType. Solicitar definicion y ajuste si debe medir solo OC. [Evidencia](../qa/evidence/kpi-contract-159c724.json). No se modifica codigo Core ni se declara defecto definitivo de formula hasta criterio gerencial. Ver [catalogo](../data-model/catalogo-kpi.md).


## Retest de seguridad H-08 — 2026-12-30 11:18:42 -05:00

Trivy 0.77.0, imagen integrada c6f2361 (Alpine 3.25.1): 16 registros frente a 512 (reduccion 96,88%), 0 criticos, 3 altos (un mismo CVE en tres paquetes BusyBox, versiones corregidas disponibles segun escaner), 10 medios, 3 bajos. Node: cuatro registros medios y cero altos/criticos. Se verifica mitigacion significativa; no es certificacion de seguridad ni ausencia de vulnerabilidades. H-08 backend: retest de mitigacion conforme, riesgo residual para revision del lider; no bloqueante por si solo para demo local, pendiente decision de equipo. H-08 Web/Movil permanece pendiente. Avisos Trivy sobre lista EOL y severidad de proveedores, sin interpretar como fin de soporte. [Evidencia minimizada](../qa/evidence/trivy-backend-c6f2361-minimized.json). No modificar imagen o dependencias desde QA; actualizacion compatible de paquetes como propuesta, no requisito adicional.


## Retest H-02 — 2026-12-30 12:43:57 -05:00

Web d2111b4 y Core c6f2361, gerente de Machala, tablero 10/10 tarjetas y login PASS. Cinco KPI sin muestra (05, 06, 07, 09, 10; hasData=false, denominator=0, AMBAR) todavía se dibujan como 0 %/0 h, sin texto sin datos. El hallazgo existente H-02 se confirma, no se abren cinco incidentes ni se solicita alterar fórmulas/tecnología. [JSON](../qa/evidence/web-dashboard-c6f2361.json) y [captura](../qa/evidence/web-dashboard-c6f2361-kpis.png). Pendiente de Dev 2, previamente comunicado; revalidar cuando haya cambio. Ejemplo Machala, no evaluar GYE con esta captura.


## Matriz de incidentes reproducidos para DOC-04 - 2026-12-30 16:03:33 -0500

Resumen de observaciones ya comunicadas o corregidas, no solicitudes nuevas. Se conservan los registros originales y los identificadores existentes; la severidad es orientativa y el cierre definitivo corresponde al equipo.

| Referencia | Defecto observado y severidad | Causa respaldada por evidencia | Correccion / retest independiente | Estado al corte |
|---|---|---|---|---|
| H-02 (Web) | KPI sin denominador se dibuja como cero. Media: interpretacion gerencial incorrecta. d2111b4, 29/12 y 30/12. | dashboard-view.tsx presenta value/status sin considerar hasData; [captura y API](../qa/evidence/web-dashboard-c6f2361.json) reproducen cinco tarjetas. | Sin commit nuevo Dev 2 en ramas consultadas. [Captura](../qa/evidence/web-dashboard-c6f2361-kpis.png). Retest solo tras cambio. | Abierto, defecto UI confirmado. |
| H-07 (Core) | Cinco de ocho rechazos carecian de identificador util de traza. Media: diagnostico/auditoria. 34fbf16, 29/12. | Guards ejecutaban rechazo antes de asignacion de trace_id; [auditoria](../qa/evidence/audit-access-denied-2026-12-29.json). | 159c724 agrega middleware antes de guards. [8/8 retest](../qa/evidence/retest-h07-159c724.json), [403 correlacionado en c6f2361](../qa/evidence/retest-otel-c6f2361.json). | Corregido y revalidado localmente. |
| KPI-06 / ciclo OC | Incluia decisiones que no eran orden de compra. Media: indicador de aprobacion. 159c724, 29/12. | Consulta approvalRequest filtraba solo decidedAt, no approvalType; [API anterior](../qa/evidence/kpi-contract-159c724.json). DOC-04 define tiempo ciclo OC. | 11ad161 agrega filtro ORDEN_COMPRA. [Retest diferencial](../qa/evidence/retest-kpi06-diferencial-c6f2361.json) con 1 decision de otro tipo, 0 OC decididas, n=0 AMBAR. | Corregido para escenario negativo; falta caso positivo OC real con QA-03. |
| Obs. Grafana (REQ-QA-10) | Tres paneles con consultas sin series aun cuando existen metricas de OTel. Baja/media: visibilidad operativa. c6f2361, 30/12. | Consultas con sufijo _total no coinciden con nombre observado en Prometheus; [diagnostico](../qa/evidence/retest-grafana-c6f2361.json) demuestra series al usar nombre disponible. | Sin commit posterior de Ops comprobado. Consulta alternativa funciona localmente; no se modifico configuracion. Retest tras cambio de Ops, incluido render de panel. | Observado en stack local; no bloquea venta ni prueba por si solo fallo Cloud. |

Caso relacionado de ausencia de datos: KPI-01 devolvia ROJO con n=0 en 159c724; 11ad161 corrige estado AMBAR y nota, [PASS integrado](../qa/evidence/retest-kpi-c6f2361.json). Se mantiene asociado al tratamiento de semantica sin datos, sin duplicar H-02 como cinco bugs. H-08 es hallazgo de dependencias con mitigacion y riesgo residual, no explotacion ni fallo funcional. H-04 fue descartado para QR/kardex observados; H-05 requiere acuerdo de politica, H-01/H-03 precisan definicion y conciliacion; H-06 tiene ciclo API verificado, no firma fisica. No se asignan nuevos IDs ni se contabilizan hipotesis. Hay cuatro comportamientos diferenciados con reproduccion, dos con correccion/retest local; aun faltan cierres y aprobacion de la rubrica.
