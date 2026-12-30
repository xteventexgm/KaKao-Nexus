# Protocolo QA-02 y QA-09 — IoT integrado c6f2361

Preparado 2026-12-30 11:29:42 -05:00 Ecuador. Base `main` c6f2361, Core/Ops ya disponibles en candidato QA local. Configuracion nueva validada con `docker compose config --quiet` para EMQX e ingesta; sintaxis del script PowerShell OK. No hay resultado funcional IoT hasta ejecutar.

## Arranque local

En el snapshot externo `entorno QA integrado c6f2361`, ejecutar `iniciar-iot-qa-local.ps1` desde PowerShell normal con Docker Desktop activo. Copias Compose conservan servicios `emqx` e `iot-ingestion-svc`, red `kakao-qa-c6f2361-net`, nombres/proyectos independientes y puertos loopback MQTT 11883, MQTTS 18883, dashboard 18084, salud ingesta 4012. Reutiliza PostgreSQL, Redis, RabbitMQ y Core 4002 de este candidato; no borra contenedores, datos ni volúmenes. Variables, bootstrap de cuentas y claves/certificados en LOCALAPPDATA (fuera de Git y OneDrive), sin imprimir contraseñas; se conserva archivo existente. Se generan certificados TLS con el script original copiado a ubicación privada. Solo se montan los 3 archivos TLS que necesita EMQX, no la clave privada CA. No modificar código de Auto 1. Validación inicial usa valores ficticios y no arranca servicios.

## Secuencia de aceptación académica

| Caso | Ejecución | Resultado esperado / evidencia |
|---|---|---|
| QA-09-A | Conectar cliente autorizado y cliente con credencial inválida al broker; publicar/subscribir un tópico autorizado | MQTT 5, conexión autorizada, denegación inválida y recepción QoS observado. |
| QA-09-B | Dispositivo intenta enviar a otro tópico (sin evento biométrico válido) | El suscriptor no recibe el mensaje prohibido, no registrar como ataque real. |
| QA-09-C | LWT, sesión persistente/reconexión, QoS 0/1/2 | Confirmar entregas y sesión por mensajes/IDs. QoS 2 de transporte solo en prueba aislada; no publicar firma falsa ni declarar lector físico probado. |
| QA-02 | `env-02` (SEDE-GYE/BOD-GYE-PT), lote `QR-GYE-COB-001` (seed 120, DISPONIBLE) | Verificar lote/stock/bodega antes; publicación MQTT real simulada (no llamada directa a endpoint interno); temperatura fuera del umbral, ingestión, cuarentena, alerta, sugerencia SCM, rechazo venta HTTP 409 y stock invariable. UI y API deben distinguirse. |
| QA-09-D | Reenvío del mismo message_id, lectura tardía, mensaje inválido, rango físico imposible | Persistencia única, tardío no dispara alerta, dead letter sanitizado; contrastar con consultas autorizadas y KPI. |
| QA-03 | Orden crítica y lector físico | Coordinar Auto 1; no simular huella ni publicar evento de firma fabricado. |

Reservar QR-MCH-WEB-001 y QR-DEMO-CONC-001 para regresiones independientes; no ejecutar flota continua ni escenarios aleatorios que alteren sus bóvedas. Antes de la excursión verificar estado de GYE, usuario y cliente de esa sede; si la prueba no tiene condiciones adecuadas, detener sin resetear. Si la API responde 409, comprobar que la razón corresponde a cuarentena, no a otra precondición. Registrar fecha/hora, IDs MQTT, commit, before/after y alcance real, PASS/FAIL/BLOQUEADO; nunca incluir credenciales, JWT, plantillas biométricas o registros crudos sensibles. El estado QA-02 UI puede quedar parcial hasta iniciar Web; QoS y otras pruebas no equivalen a aprobación física.
## Primer arranque — 2026-12-30 11:32:33 -05:00

Consola del usuario: bootstrap de ocho cuentas y certificados TLS completado, imagen EMQX descargada, volumen nuevo creado. Compose reporto EMQX unhealthy, no inicio ingesta. Core sigue ready en 4002. Dashboard no respondio al sondeo HTTP; causa aun no identificada. Se preparo diagnostico de solo lectura del contenedor con salida redactada, sin borrar volumenes ni modificar configuracion original. QA-02/09 siguen pendientes.

## Diagnostico y ajuste minimo local — 2026-12-30 11:36:08 -05:00

EMQX 5.8.4 reinicia (exit 127, 13 reinicios, unhealthy). Log: call_hocon_failed; validacion required_field path node.data_dir en emqx_conf_schema. Se comprobo que emqx.conf original del snapshot no declara esta ruta, aunque Compose monta el volumen en /opt/emqx/data. Copia emqx.qa-local.conf anade exclusivamente node.data_dir = /opt/emqx/data y Compose QA monta esa copia. No se altera el archivo original ni se eliminan volumenes; Docker Compose config --quiet PASS (solo sintaxis Compose). Retest de arranque pendiente. No cerrar QA-02/09 por este ajuste.

## Retest de arranque — 2026-12-30 11:41:11 -05:00

Con node.data_dir corregido, Compose reporta unhealthy tras 116,3 s. Verificacion independiente posterior: GET http://127.0.0.1:18084/status HTTP 200, nodo emqx@emqx is started; GET dashboard 200, MQTT 5 CONNECT autenticado con cuenta demo env-02 recibe CONNACK reason 0 (sin publicar telemetria), Core ready. El problema original HOCON queda superado en copia local; healthcheck requiere diagnostico. Preparado asistente local para verificar el resultado del healthcheck original y probar curl/wget dentro del contenedor antes de cambiarlo, sin modificar fuente de Auto 1. Si no hay cliente HTTP comprobable, detener y obtener diagnostico; no deshabilitar comprobacion. Ingesta aun no iniciada.

## Healthcheck original - 2026-12-30 11:44:16 -05:00

El usuario confirma HTTP 200 y Docker unhealthy. El comando emqx ctl status reporta Node emqx@emqx not responding to pings. PowerShell 5.1 interrumpe los sondeos por stderr nativo; se corrigio el manejo en script externo QA y se comprobo con una simulacion de stderr y exit 7. Alternativa HTTP interna y arranque de ingesta pendientes de retest. No implica falla de autenticacion MQTT ni confirmacion de causa del ping.

## Retest healthcheck - 2026-12-30 11:49:35 -05:00

Healthcheck original exit=1. Sondeos curl/wget no verificaron estado interno; el script se detuvo sin cambiar ni recrear broker. HTTP externo vuelve a responder 200, nodo iniciado. Se agrega alternativa local Bash HTTP con validacion de codigo 200 y texto is started, y diagnostico de hostname/resolucion/herramientas cuando no pasa. Pendiente de ejecutar en Docker del usuario; no se cierran pruebas IoT.

## Arranque integrado y pruebas MQTT - 2026-12-30 11:51:38 -05:00

Consola del usuario: curl/wget exit 127; Bash HTTP exit 0. Se aplica healthcheck local que valida HTTP 200 y estado iniciado; EMQX 5.8.4 healthy (9,4 s), ingesta build OK (65,4 s) y healthy. Tres endpoints HTTP 200 verificados independientemente (Core 4002, Ingesta 4012, EMQX 18084). Ingesta ready: postgres, redis, mqtt, rabbitmq up; cuatro reglas activas R-CLIM-01, R-BIO-02, R-BIO-03, R-OPS-04. No se modifican archivos originales ni se borran volumenes. La causa del ping interno original no se ha confirmado; workaround solo QA local.

QA-09 parcial: 4/4 PASS con MQTT 5 real. CONNACK 0, SUBACK propio QoS 1 y ajeno 135 (Not authorized), contraseña incorrecta y conexion anonima CONNACK 134, MQTTS autenticado validando CA/nombre del certificado (tls=true). Evidencia: evidence/QA-09-mqtt-acl-tls-c6f2361.json. No se publicaron eventos ni telemetria. QoS de publicacion, LWT, persistencia, deduplicacion y QA-02 funcional aun pendientes. QA-03 requiere lector fisico.

## Ejecucion funcional - 2026-12-30 12:16:05 -05:00

- QA-02 API/MQTT local: 14/14 PASS. Perfil gerente general (no hay gerente GYE en seed); regla R-CLIM-01 activa, pico 30 C > 25 C, sensor simulado env-02 por MQTTS QoS 1. Unico lote positivo en BOD-GYE-PT, QR-GYE-COB-001: DISPONIBLE -> CUARENTENA_CALIDAD, stock 120 -> 120; alerta CRITICA persistente y una sugerencia SCM. Venta denegada HTTP 409 por CUARENTENA_CALIDAD, sin kardex adicional ni ventas. Machala 50/5 sin cambio. Reenvio mismo message_id no duplica alerta ni sugerencia. Consulta PostgreSQL BEGIN READ ONLY: una fila iot.telemetry_climate, is_late=false; una auditoria IOT_QUARANTINE_TRIGGERED con trace_id no unknown. Evidencias [API/MQTT](evidence/QA-02-climate-c6f2361.json) y [DB/auditoria](evidence/QA-02-db-c6f2361.json). QA-02 conserva pendiente UI; no se declara E2E visual completo. Lote GYE queda en cuarentena para demostracion, sin reset ni liberacion.
- QA-09: 4/4 conexion, ACL suscripcion propia/ajena, negativa credencial/anonimo y CA TLS; 7/7 ingesta, QoS 0 y 2 persistidos, tardio marcado sin efecto, rechazo de rango y dead letter sanitizado sin nueva alerta/reposicion; QoS 1 y message_id unico verificados con QA-02. 8/8 sesion/LWT: publicacion desconectado, sessionPresent, buffer recuperado, desconexion abrupta, offline, restauracion online retain. Broker EMQX 5.8.4 local. Evidencias [ACL/TLS](evidence/QA-09-mqtt-acl-tls-c6f2361.json), [ingesta](evidence/QA-09-ingestion-c6f2361.json), [sesion](evidence/QA-09-session-c6f2361.json). PASS transporte/simulador local; no equivale a buffer del firmware fisico ni a prueba de firma. Se mantiene estado retenido online del sensor simulado. No se publica biometria.
- QA-03 pendiente de equipo Auto 1/lector bio-01. Scripts de ejecucion especificos permanecen en snapshot local, no se suben secretos, archivos .env, claves ni logs brutos. Reproducir en fixture limpio, no repetir QA-02 sobre el lote ya en cuarentena.

Control previo a entrega 2026-12-30 12:16:39 -05:00: Gitleaks 8.30.1, escaneo del directorio team-docs-qa con redaccion 100%, exit 0, no leaks found. git diff --check sin errores (avisos de conversion LF/CRLF). Las evidencias contienen identificadores de prueba y trace_id, sin credenciales ni .env. No demuestra ausencia absoluta de secretos en historial o fuera del directorio.


## Retest visual QA-02 - 2026-12-30 12:27:47 -05:00

Web d2111b4 (sin cambios versionados en team-core/web respecto a c6f2361), Core integrado c6f2361, entorno local 3003/4002. Secuencia posterior al evento MQTT ya documentado, sin volver a emitirlo: ERP muestra QR-GYE-COB-001 en CUARENTENA_CALIDAD con 120 unidades; SCM muestra sugerencia; gemelo digital muestra alerta de GYE; certificado muestra R-CLIM-01: Pico termico critico 30 C > 25 C (HR 55%); alerta persiste tras nuevo login. Primera corrida 5/6: el selector del certificado capturo solo el encabezado; retest 3/3 confirma texto completo y persistencia, sin cambio de aplicacion. Venta desde Web 5/5: un POST de prueba sobre el lote aislado devuelve HTTP 409 y presenta Venta rechazada; stock 120, kardex y ventas sin cambios; fixtures Machala 50/5 intactos. QA-02 PASS funcional y visual en secuencia local, no prueba de actualizacion en vivo durante la publicacion ni sensor fisico. Sin nueva telemetria ni reset.

Evidencias: [corrida inicial](evidence/QA-02-web-c6f2361.json), [retest certificado y alerta](evidence/QA-02-web-followup-c6f2361.json), [venta rechazada](evidence/QA-02-web-sale-denied-c6f2361.json). Capturas: [ERP](evidence/QA-02-web-c6f2361-erp.png), [SCM](evidence/QA-02-web-c6f2361-scm.png), [gemelo](evidence/QA-02-web-c6f2361-twin.png), [certificado](evidence/QA-02-web-followup-c6f2361-certificado.png), [alerta](evidence/QA-02-web-followup-c6f2361-alerta.png), [rechazo Web](evidence/QA-02-web-sale-denied-c6f2361.png). Los resultados iniciales se preservan para trazabilidad; prevalece el retest del selector.
