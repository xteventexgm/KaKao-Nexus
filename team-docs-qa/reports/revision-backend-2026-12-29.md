# Revisión de cambios del backend y solicitud de retest QA

Fecha: 29/12/2026. Responsable: Docs/QA. Fuente examinada en GitHub (lectura): rama `feat/core-frontend-proposals`, commit `34fbf16dbd44eddd1c26395abf89669e78ef8ccc`, comparación con main `d2111b42` (2 commits, 39 archivos modificados). Main seguía en el baseline al consultar. No se ha mezclado la rama remota con Docs/QA ni se ha ejecutado este backend.

- [Propuestas del backend a otros equipos, sección 5](https://github.com/xteventexgm/KaKao-Nexus/blob/34fbf16dbd44eddd1c26395abf89669e78ef8ccc/team-core/backend/docs/PROPUESTAS_A_OTROS_EQUIPOS.md).
- [Comparación de cambios](https://github.com/xteventexgm/KaKao-Nexus/compare/d2111b42...34fbf16dbd44eddd1c26395abf89669e78ef8ccc).

## Seguimiento de hallazgos preexistentes

| ID | Respuesta informada por Core | Retest independiente previsto | Estado QA |
|---|---|---|---|
| H-01 | KPI-03 por merma real; campos hasData, denominator y note opcional | Confirmar cálculo y definición contra catálogo y datos conocidos; comprobar estado sin muestras | Pendiente |
| H-02 | Eliminados valores fijos sin datos; indicador hasData | Probar ausencia de telemetría y registros; verificar UI sin señal engañosa de cumplimiento | Pendiente |
| H-03 | KPI-08 con valoración monetaria | Confirmar fórmula, período, unidad, denominador y valores con fixture conocido | Pendiente |
| H-04 | Restricción de sede en lectura de lotes y kardex | Gerente sede UIO consulta recurso de MCH: 403 sin fuga y registro auditable; control positivo en sede propia | Pendiente |
| H-05 | REQUIRE_RECEPTION_DOCUMENT configurable; false por defecto; hasEvidenceDocument en auditoría | Acordar true para demo si la evidencia fotográfica es obligatoria; verificar rechazo sin documento y recepción con documento válido | Decisión de política y retest pendientes |
| H-06 | POST /api/v1/erp/batches/:qr/request-release genera aprobación LIBERACION_CUARENTENA | Verificar solicitud, rol/sede, separación de funciones, firma según política y transición real del lote | Pendiente |

Core informa build OK, 18/18 unitarias, 7/7 de integración, 4/4 contenedores saludables y contrato OpenAPI actualizado a 63 rutas. Estos son resultados comunicados por Core, no ejecutados por Docs/QA. No se cierra ningún hallazgo hasta cotejar su criterio de cierre en un entorno autorizado.

## Solicitudes a equipos y líder

1. Confirmar que el commit indicado es la versión a probar, cuándo se integra a main y qué cambios posteriores afectan el contrato.
2. Proporcionar procedimiento de despliegue, URL API/web de pruebas, usuarios demo por rol/sede mediante canal privado, fixtures reiniciables y evidencias de las ejecuciones reportadas.
3. Resolver H-05: acordar con Core y líder si la recepción sin documento debe bloquearse en demo; confirmar configuración efectiva, no solo valor por defecto.
4. Confirmar definición y fuente de KPI-03 y KPI-08 con BI y gerencia; alinear la UI para que hasData=false se distinga visualmente de una medición satisfactoria.
5. Coordinar el acceso a bio-01, broker MQTT, BI e IA cuando estén disponibles; no confundir simulación con prueba de hardware real.

## Impacto sobre documentos y QA

- Revisar C4/despliegue y manual de instalación por los cambios Docker; confirmar puertos y arquitectura integrada antes de cerrar.
- Revisar DER/diccionario por la migración user_push_tokens; revisar contratos/versiones y catálogo de KPI.
- Revisar P1 TO-BE por endpoint de solicitud de liberación, y P2 TO-BE por la política de documento en recepción. Mantener validación de Bizagi, repetir si cambia el flujo.
- Extender pruebas de regresión por QR público (sin JWT, sin precios/costos), alertas persistentes/ack por roles, CRM Kanban, listado de documentos, notificaciones push y liberación de cuarentena. No ejecutar mutaciones o carga en producción; utilizar fixtures autorizados y aislados.
- Mantener escenario k6 de 30 intentos sobre lote demo de cinco unidades y comprobar stock final; no ejecutar hasta contar con autorización y fixture aislado.

## Registro de incidencias

Usar [incidentes.md](incidentes.md) como registro vivo. Anotar versión, ambiente, pasos, esperado/observado, severidad, evidencia, responsable, commit de corrección y resultado del retest. Los nuevos casos de regresión no constituyen fallos confirmados. No registrar credenciales, tokens ni datos biométricos.

## Alineación con Ops — revisión adicional (29/12/2026)

Se comparó el backend `34fbf16` con Ops `6f9b28b`. Ambas ramas están disponibles localmente. Main sigue en `d2111b4` y develop en `83f2b6f` en las referencias descargadas. El líder debe fijar la rama de integración; QA no hará merge por su cuenta.

- El backend configura exclusivamente el exportador de trazas OTLP HTTP en `src/instrumentation.ts`. Ops tiene pipelines receptores para trazas, métricas y logs. Proponer exportación OTLP de métricas y logs, acordando nombres/unidades y correlación sin secretos. Prometheus ya tiene scrape del Collector en 8889; el job directo del backend /metrics está comentado y solo se requiere si Ops decide usar el scrape directo, evitando duplicar series.
- El Compose del backend ya declara OTEL_EXPORTER_OTLP_ENDPOINT y OTEL_SERVICE_NAME en environment, pero no fija un endpoint efectivo ni conecta el backend con la red externa de Ops. Mantener el Compose local aislado; acordar Compose integrado/override que una backend a kakao-nexus-net con endpoint http://otel-collector:4318 y las dependencias adecuadas, sin duplicar bases ni puertos.
- QA deberá evidenciar trazas, métricas, logs y correlación en Tempo/Prometheus/Loki/Grafana tras arrancar el ambiente integrado. Esta revisión es estática, no prueba transporte real.
