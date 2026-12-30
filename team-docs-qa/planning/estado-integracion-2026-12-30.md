# Estado de integración y plan de cierre QA — 30/12/2026

Corte: 2026-12-30 10:55:07 -05:00 (Ecuador). Inventario de código tras `git fetch`, sin fusionar ni modificar ramas de otros equipos. Base integrada: `origin/main` **c6f2361**. Rama propia: `docs/qa-kevin`, checkpoint `bee29d2`.

## Cambios confirmados en Git y alcance de verificación

| Componente | Referencia integrada | Novedad observada / reportada | Estado QA |
|---|---|---|---|
| Docs/QA | PR #3, `5f1727f` | Documentación y evidencias previas hasta `936016f` integradas. | Pruebas previas válidas para su baseline; nuevo candidato pendiente. |
| Core backend | PR #6, `90accd0`, contenido backend/contratos equivalente a `11ad161` | Base Alpine Node 24, eliminación de npm global, actualización OTel, variables de entorno sin defaults de Compose, KPI-01 sin datos y KPI-06 orden de compra. Dev 1 reporta 23/23 unitarias, 8/8 integración y 4/4 contenedores. | Retest H-08/Trivy, KPI-01/06, integración y correlación OTel pendientes; el informe del desarrollador no es un PASS independiente. |
| Ops | PR #4 `f5d8e0e`; PR #7 `93932dc` | Compose modular y credenciales por variables; observabilidad con paneles de latencia y solicitudes. | Configuración local válida; ejecución integrada y señales OTLP pendientes. |
| IoT/biometría | PR #8 `c6f2361` | EMQX, ingesta, esquemas TimescaleDB, simuladores, deduplicación/reglas y puente de lector SecuGen. | Código disponible; MQTT y QA-02 pendientes de ejecución; QA-03 requiere lector físico y evidencia de Auto 1. |
| Web/móvil | `d2111b4` como última referencia previa | Sin diferencias de código detectadas respecto a esa referencia en sus directorios. | QA-01 ya probado en versiones anteriores; H-02 visual pendiente de retest tras corrección. APK e integración móvil aún por confirmar. |
| BI/IA | Sin diferencias detectadas en los directorios BI/IA frente a `d2111b4` | Infraestructura Ops no equivale a ETL/Metabase/chatbot funcional. | Pendiente de evidencia de los responsables. |

## Prioridades conforme a DOC-04

1. Levantar candidato integrado aislado; verificar healths; retest H-08 mediante Trivy (documentar hallazgos reales, no exigir cambios de tecnología ni cero CVE sin criterio acordado). Retest KPI-01 y KPI-06; comprobar trazas, métricas y logs de solicitudes. H-07 y H-06 ya tienen evidencia anterior: regresión focalizada en último candidato cuando proceda.
2. Ejecutar QA-02 (excursión MQTT, cuarentena, bloqueo de venta; QoS, ACL, LWT/reconexión y deduplicación según guía); coordinar QA-03 (OC superior al umbral y lector físico). Conservar evidencia real; no sustituir la huella física por simulaciones ni declarar éxito basándose solo en código.
3. Completar evidencia de BI/IA, negativas y restauración integrada con responsables; contrastar diagramas, DER/diccionario, ADR, manuales, catálogo KPI y guía de instalación con la versión disponible. No repetir indiscriminadamente pruebas ya documentadas; priorizar regresión relevante del candidato final.
4. Actualizar informe y matriz de aceptación y registro de incidentes; separar fallos funcionales confirmados, riesgos de seguridad, bloqueos y mejoras propuestas. Cierre documental y ensayo de defensa con margen previo a la entrega del 6 de enero.

## Preparación local (fuera del repositorio)

Snapshot `entorno QA integrado c6f2361` a partir de Git archive, con copias de Compose para QA. Se usan proyectos, red, contenedores y volúmenes independientes, puertos en loopback (API 4002) y variables demo generadas localmente fuera del repositorio y OneDrive. El Compose de origen no fue modificado. `REQUIRE_RECEPTION_DOCUMENT=false` mantiene el valor por defecto pendiente de definición del líder; no significa que H-05 esté cerrado. El perfil BI no se activa todavía. `docker compose config --quiet` PASS para Ops (8 servicios) y Core (1 servicio); no prueba salud de los contenedores. Docker Desktop no estaba accesible en la sesión, arranque pendiente. No borrar los entornos 34fbf16/159c724 ni sus volúmenes.

## Acuerdo de trabajo

Alcance académico: cumplir los documentos oficiales y conservar evidencias reproducibles. Correcciones necesarias para aceptación y seguridad básica se notifican con evidencia y responsable; mejoras opcionales se debaten, no se imponen. Agrupar cambios en bloques coherentes antes de commit/push; no fusionar main (responsabilidad del líder). No publicar secretos, archivos .env, JWT ni datos biométricos. Las alertas de secret scanning se verifican con el líder antes de cerrar; si una credencial real fue expuesta, rotarla. Mantener fechas, commits y resultados observados; no confundir reportes de compañeros con ejecución independiente.

## Incidencia de preparacion local - 2026-12-30 11:05:16 -05:00

El primer intento de arranque desde PowerShell del usuario no encontro el archivo de variables preparado en el contexto aislado de la sesion del asistente. Docker Desktop estaba activo y los contenedores anteriores seguian detenidos; no se creo el nuevo stack. Se preparo iniciar-qa-local.ps1 fuera de Git en el snapshot c6f2361: crea variables aleatorias en LOCALAPPDATA del usuario, las conserva entre ejecuciones, valida Compose sin mostrarlas y arranca Ops antes de Core. Sintaxis comprobada; ejecucion real pendiente. No es un defecto del backend ni se requiere un cambio de otro equipo.

## Arranque y retest integrado — 2026-12-30 11:15:09 -05:00

- Salida PowerShell del usuario: build Alpine completado, 8 servicios Ops y backend activos, red y volúmenes propios; API live `ok`, ready `ready` (30/12/2026 11:10:25 Ecuador). Imagen `kakao-qa-c6f2361-core-backend:latest`, manifest list `sha256:4b8f7d129265108ea263d2bb1cf89c03f2089e822d221fb4342673b75796f839`. Verificación HTTP independiente: PostgreSQL, Redis, RabbitMQ `up`. REQ-QA-09 avance local; inspección selectiva de redes/instancias pendiente.
- KPI-01 PASS sin ventas (AMBAR, hasData=false, denominador=0, nota). KPI-06 PASS caso sin decisiones; bandeja contiene 1 OC pendiente, 0 decididas; lectura estática confirma filtro ORDEN_COMPRA, retest diferencial con otras decisiones pendiente. H-07 regresión 403 con trace ID coherente PASS. Evidencia `../qa/evidence/retest-kpi-c6f2361.json`.
- REQ-QA-10 parcial: correlación de login 201 y rechazo 403 comprobada en Tempo y Loki por trace ID; Prometheus target UP y contadores HTTP 200/201/403 presentes; Grafana health DB ok. Tempo/Loki /ready inicialmente 503, luego 200. No se ha probado venta 201 ni paneles Grafana. Evidencia `../qa/evidence/retest-otel-c6f2361.json`.
- H-08: reescaneo Trivy de nueva imagen pendiente. No se solicita cambio tecnológico adicional. No se publican tokens, contraseñas, archivos .env ni registros crudos con posibles datos sensibles.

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
