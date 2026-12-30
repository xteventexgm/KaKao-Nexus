# Protocolo conjunto QA/Ops - Core 159c724 + Ops 42d6b92

Preparado 2026-12-29 22:57:17 -05:00. No ejecutado: se verificaron los archivos de ambas referencias, no el runtime integrado. Coordinar con Auto 2 antes de arrancar contenedores o mutar datos. No sustituir los dos ambientes locales previos ni destruir sus volumenes.

## Precondiciones
- Lider autoriza version candidata y anfitrion/ventana de prueba; registrar SHAs exactos.
- Ops prepara postgres-timescale, redis, rabbitmq y observability; backend se une a kakao-nexus-net mediante docker-compose.ops-integration.yml; una sola instancia de cada dependencia dentro del stack integrado. Evitar colisiones con 4000/4001, 5432/15432/15433, 6379/16379, 5672/5673 y 15672/15673 de stacks previos; ajustar puerto host y enlace loopback o red demo aprobada. No publicar credenciales ni exponer DB a Internet.
- Ops provee health de stack, URL backend/Tempo/Loki/Prometheus/Grafana, usuario demo, fixture dedicado de venta y roles para 403. Confirmar flags de evidencia, no resetear datos compartidos sin autorizacion.
- Prometheus: otel-collector:8889, sin scrape directo backend. Esperar al menos intervalo de exportacion de 15 s y scrape antes de evaluar.

## Matriz de prueba
| ID | Esperado | Evidencia |
|---|---|---|
| REQ-QA-09 | Dependencias compartidas, no duplicacion de DB/Redis/RabbitMQ, red y readiness | compose ps, inspect selectivo sin env ni secretos, ready |
| REQ-QA-10 T | Venta demo HTTP 201 y rechazo 403 con header/body/audit correlacionados; traza de cada solicitud en Tempo | IDs de correlacion, consulta trace y atributo kakao.trace_id (distinguir X-Trace-Id del trace ID OTLP si difieren) |
| REQ-QA-10 L | Log correspondiente localizable en Loki por correlacion, sin token ni payload sensible | consulta sanitizada y fecha/hora |
| REQ-QA-10 M | Target collector UP; metricas recibidas y cambio coherente de contadores/latencia tras solicitudes, sin doble scrape | consultas Prometheus, series y antes/despues |
| REQ-QA-10 G | Grafana muestra fuentes y paneles con datos reales, no solo dashboard provisionado | captura y consulta |
| QA-10 | Backup/restore autorizado en BD temporal de stack integrado, comparacion, sin sobrescribir fuente | evidencia Ops/QA, warning Timescale continuous_agg se documenta |
| REQ-QA-03 | Reconciliar 10 KPI por sede/snapshot/periodo y 3 drill-downs; ETL idempotente y solo lectura de fuente Core/IoT | consulta API/SQL/Metabase y prueba de aislamiento |

Las metricas Prometheus son agregadas; no exigir identificador individual de cada solicitud en una etiqueta de serie por alta cardinalidad. Correlacionar trazas/logs mediante trace ID y atributos; si existen exemplars, evidenciar enlace, no inventarlo. Evidenciar fallos si hay traza/metricas/logs ausentes. No atribuir prueba de integracion al smoke local 4001.

## Pendientes externos
Auto 1: telemetria/biometria fisica y reglas, prueba MQTT. Auto 2: ETL y tres drill-downs, backup integrado, observabilidad y evidencia. Core/Dev2/lider: H-02, H-05, H-08 y decisiones KPI. QA: validar evidencias, regresion y retests versionados.