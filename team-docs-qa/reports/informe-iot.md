# Informe técnico IoT y biometría

**Versión 0.1 — diseño contrastado con contratos, 29/12/2026.** Responsable de implementación: Auto 1; consolidación: Docs/QA. No se ha validado el hardware ni el broker integrado.

## Objetivo y dispositivos
Controlar condiciones del cacao, accesos físicos y abastecimiento, con trazabilidad por sede. DOC-03 §3 define:

| Dispositivo | Ubicación objetivo | Tipo | Cadencia objetivo |
|---|---|---|---|
| bio-01 | Machala, bóveda A | Huella física real requerida | Evento y heartbeat 30 s |
| env-01..03 | Machala, Guayaquil, Quito | Clima simulado o sensor | 10 s y excursión |
| door-01..02 | Bóvedas / planta | Puerta, simulación | Cambio de estado |
| stock-01 | Según inventario Auto 1 | Tolva, simulación | 15 s / cambio |

La asignación final de lotes, almacenes y dispositivos se verifica con Auto 1, sin asumir que el equipo esté conectado.

## Mensajería y seguridad
Contrato: `packages/contracts/src/mqtt/topics.ts` y esquemas Zod. Formato `aureakakao/{mch|gye|uio}/{tipo}/{device_id}/{canal}`.

| Canal | QoS | Retain objetivo | Dirección y finalidad |
|---|---:|---|---|
| status | 0 | Sí | Dispositivo → broker; heartbeat y LWT |
| climate/…/telemetry | 1 | No | Dispositivo → ingesta; temperatura y humedad |
| door/…/event, stock/…/event | 1 | No | Dispositivo → ingesta; cambios |
| biometric/…/event | 2 | No | Dispositivo → ingesta; acceso / firma |
| …/cmd | 1 | No | Ingesta → dispositivo; modo / alarma |

Usar MQTT 5.0, EMQX 5.8 objetivo, MQTTS 8883 con certificados, 1883 solo ambiente privado de desarrollo. Credenciales por dispositivo, ACL limitado a tópico propio y denegación por defecto; ingesta suscribe canales necesarios y publica comandos autorizados. QoS 2 no sustituye idempotencia a nivel de aplicación: deduplicar message_id y comprobar no repetir efectos tras reconexión.

## Reglas y respuesta esperada

| Regla | Predicado de diseño | Efecto esperado | Evidencia de aceptación |
|---|---|---|---|
| R-CLIM-01 | T >22 °C o HR >65 % en dos lecturas seguidas, o pico T >25 °C (DOC-03 §4.1; configuración vigente por validar) | Cuarentena lote, alerta web/móvil, sugerencia SCM | T=28 °C en fixture, evento, alerta, estado ERP y bloqueo venta |
| R-BIO-02 | 3 fallos consecutivos dentro de 2 minutos | Alerta seguridad, bloqueo preventivo según regla | Tres lecturas físicas no registradas autorizadas, log y UI |
| R-BIO-03 | Firma autorizada de OC crítica | Validar identidad, SoD y solicitud pendiente; auditar decisión | OC > USD 2000, firma real, audit y estado |
| R-OPS-04 | Puerta abierta >120 s o tolva <20 % | Alerta operativa; sugerencia reposición si tolva baja | Telemetría, alerta y sugerencia única, trazabilidad |

Los umbrales, duración, efecto y reglas reales deberán cotejarse con el motor operativo. El puente REST interno ya existe en Core, no demuestra la suscripción MQTT. El contrato biométrico admite hash SHA-256 válido, employee_code, approval_id en firma, confidence, timestamp y replayed; rechaza campos adicionales. Nunca registrar imágenes ni plantillas de huella, y redactar hashes en evidencias públicas.

## Evidencia pendiente y protocolo
1. Registrar modelo físico y conexión (foto sin datos personales), puerto, modo, firmware y responsable; no inventar conexión USB/UART.
2. Capturar configuración ACL/TLS sin secretos y versión EMQX; confirmar sesiones y persistencia.
3. Demostrar QoS 0/1/2, ACL negativa, LWT abrupto, buffer y deduplicación tras reconexión en ambiente demo.
4. Cruzar message_id → telemetría TimescaleDB → evento/regla → puente Core → audit_logs/estado UI, anotando UTC y hora local. Para clima capturar tabla iot.telemetry_climate y estado previo/posterior.
5. Publicar log redactado y captura en qa/evidence con commit y responsable. Identificar claramente simulación vs lector real.

**Estado:** contratos disponibles y diseño BPMN preparado. Faltan código/DDL final de ingesta, ACL efectiva, logs físicos, reglas y prueba integrada. Ver [pruebas](../qa/plan-pruebas.md) y DOC-03 §§2–3.

## Retest IoT integrado c6f2361 - 2026-12-30 12:16:05 -05:00

| Caso | Resultado | Limite / evidencia |
|---|---|---|
| QA-02 | PASS funcional API/MQTT, 14/14 + DB/auditoria PASS | UI pendiente; simulador env-02, GYE 120 -> 120, cuarentena, alerta, sugerencia, venta 409, no duplicado, Machala intacta. [API](../qa/evidence/QA-02-climate-c6f2361.json), [DB](../qa/evidence/QA-02-db-c6f2361.json) |
| QA-09 | PASS local de transporte e ingesta | 4/4 ACL/TLS + 7/7 ingesta + 8/8 sesion; QoS 0/1/2, reconexion/buffer del broker, LWT, retain, idempotencia, tardio y dead letter. [ACL](../qa/evidence/QA-09-mqtt-acl-tls-c6f2361.json), [ingesta](../qa/evidence/QA-09-ingestion-c6f2361.json), [sesion](../qa/evidence/QA-09-session-c6f2361.json) |
| QA-03 | PENDIENTE | Firma fisica y OC critica coordinada; no simular huella. |

[Protocolo y detalle del arranque](../qa/retest-iot-c6f2361.md). Healthcheck HTTP local verificado; no cambio de tecnologia ni fuente de Auto 1. Observacion comunicada por Kevin al equipo. QA-02 no se declara E2E visual completo hasta validar Web; QA-09 no certifica hardware ni buffer local del firmware.


## Cierre funcional y visual QA-02 local - 2026-12-30 12:27:47 -05:00

QA-02 PASS en c6f2361 (Web d2111b4 sin cambios versionados): MQTT/API/DB previamente aprobados, ERP, certificado R-CLIM-01, sugerencia SCM, gemelo digital y alerta persistente comprobados posteriormente en Web. Retest visual 3/3 tras selector inicial incorrecto; venta desde Web 5/5, HTTP 409 y aviso visible, stock GYE 120 y kardex/ventas sin cambios; Machala 50/5 intacta. Evidencia secuencial con sensor simulado, no captura en vivo durante publicacion ni hardware fisico. [Detalle y capturas](../qa/retest-iot-c6f2361.md), [retest visual](../qa/evidence/QA-02-web-followup-c6f2361.json), [rechazo Web](../qa/evidence/QA-02-web-sale-denied-c6f2361.json). QA-03 requiere coordinacion del lector real; QA-09 conserva alcance local documentado.
