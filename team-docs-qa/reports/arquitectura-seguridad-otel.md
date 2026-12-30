# Informe de arquitectura, seguridad y observabilidad

**Versión 0.1 — revisión documental, 29/12/2026.** Baseline de producto `d2111b42`. No es un certificado de seguridad ni de despliegue.

## Arquitectura y decisiones

El SIG de Aurea Kakao integra operación multi-sede (ERP, CRM, SCM, workflow), gobierno de identidad, datos IoT y asistencia gerencial. La web y la app consumen la API NestJS con contratos compartidos; PostgreSQL concentra transacciones y esquemas analíticos/temporales. Redis soporta coordinación/caché; RabbitMQ y Outbox desacoplan eventos. Los componentes especializados de ingesta, BI e IA se mantienen separados.

Consultar [C4 contexto](../architecture/c4-01-context.md), [contenedores](../architecture/c4-02-containers.md), [componentes](../architecture/c4-03-components.md), [despliegue](../architecture/deployment-preliminar.md) y [los seis ADR](../architecture/adr/). El alcance de cada componente es distinto de su estado de ejecución.

## Matriz de controles de seguridad y resiliencia

| Riesgo / categoría OWASP orientativa | Control documentado o esperado | Validación requerida |
|---|---|---|
| Acceso indebido a otra sede / control de acceso | JWT, roles y scope en API, SoD; no confiar en ocultar botones | QA-05 a QA-07; probar también QR y kardex directos |
| Manipulación de parámetros / inyección | DTO, Zod en contratos, queries parametrizadas; herramientas IA restringidas | Valores inválidos, cuerpos adicionales, consulta ajena; inspeccionar trace |
| Autenticación rota | JWT expiración y renovación; OIDC opcional; rate limit | Sesión vencida, token alterado, intentos repetidos controlados |
| Exposición de datos / criptografía | TLS HTTPS/MQTTS objetivo; mínimo privilegio; sin huella cruda; recortar logs | Certificados, ACL, escaneo de evidencias y roles |
| Configuración insegura | .env locales, puertos de BD privados, CORS restringido; demo switcher desactivado fuera de pruebas | Inspeccionar configuración final sin publicar secretos |
| Componentes vulnerables / cadena de suministro | Lockfiles; Gitleaks, npm audit, Trivy | Salidas CI con versión, fecha y decisión por hallazgo |
| Integridad transaccional | FOR UPDATE, idempotencia y Outbox | QA-04, repetir clave sin segunda venta; caída de broker en demo |
| Fallos de auditoría | Audit logs, actor, sede y trace_id; objetivo append-only | Relacionar operación y rechazo 403; comprobar permisos de modificación |
| Fallo de proveedor o cache | Degradación IA, timeout, fallback SQL de KPI / Redis | Falla autorizada en sandbox; sin inventar cifras y sin perder transacción |
| Pérdida de datos | backup.sh / restore-test.sh, volúmenes Docker | Restauración aislada, conteos antes/después y consulta funcional |

La inspección encuentra controles en repositorio, pero su eficacia y cobertura quedan pendientes. No divulgar tokens, hashes biométricos o credenciales ni provocar fallas sobre producción.

## Observabilidad

Auto 2 reportó el 28/12 nueve contenedores arriba y cinco targets Prometheus disponibles en su prueba de infraestructura, según `team-automation/ops/docs/OPS_GUIDE.md`. No reproduce una traza de negocio integrada. Collector OTLP recibe por 4317/4318, Tempo conserva trazas, Loki logs, Prometheus métricas y Grafana visualiza. La guía informa correlación por trace_id; comprobar sobre una venta demo y un rechazo 403.

| Prueba | Evidencia requerida | Estado |
|---|---|---|
| Health de API y stack | Fecha, commit, HTTP y estado contenedor | Reportado por Auto 2 para stack; API integrada pendiente |
| Trazabilidad venta | ID venta, trace_id, span API/BD y log redactado | Pendiente |
| Trazabilidad IoT | message_id correlacionado a alerta y auditoría | Pendiente |
| Latencia | p95 de k6 y ventana correspondiente | Pendiente |
| Resiliencia | pérdida IA/Redis/broker y recuperación en ambiente autorizado | Pendiente |
| Restauración | log backup/restore y conteos | Pendiente de repetir y recibir evidencias |

## Fuentes y cierre
DOC-04 §§4–6; `team-core/backend/docs/BACKEND_GUIDE.md`; `team-automation/ops/docs/OPS_GUIDE.md`; contratos; [registro de hallazgos](incidentes.md). Solicitar a Auto 2 escaneos, proxy/TLS y traza real. Aceptación solo tras revisión de controles y evidencias fechadas.
