# Evidencias de QA

Guardar aquí solo resultados reales, reproducibles y redactados: logs, capturas de pantallas y reportes de herramientas. No guardar JWT, contraseñas, claves VPN, imágenes/templates de huella, hashes biométricos, datos privados ni dumps de BD.

Nombre sugerido: QA-XX_fecha_commit_tipo.ext. Por caso adjuntar un registro con:
- ID y requisito, responsable, commit/tag, fecha y zona, ambiente (sin contraseñas ni IP privada).
- Fixture demo, precondiciones y pasos, esperado y observado (con códigos/valores).
- Estado PASS / FAIL / BLOQUEADO / NO EJECUTADO, no inventar resultado.
- Ruta de evidencia sanitizada, incidencia relacionada y commit de retest si aplica.

Los archivos backend-test-results.md y backend-explain-analyze.md fueron recibidos del equipo Core. No modificar sus resultados; cualquier nueva verificación va en archivo independiente. No tratar captura de compañero como prueba realizada por QA.


## Indice para la auditoria y defensa (DOC-04 seccion 5) - 2026-12-30 16:00:30 -0500

Referencia local integrada c6f2361, Web d2111b4 (arbol sin cambios). Se conservan los resultados originales y su identificacion; este indice no constituye una nueva ejecucion.

| Tipo obligatorio | Estado y evidencia | Limite / siguiente accion |
|---|---|---|
| 1. Unitarias | Core reporta 23/23 PASS en [actualizacion seccion 8](https://github.com/xteventexgm/KaKao-Nexus/blob/11ad161/team-core/backend/docs/PROPUESTAS_A_OTROS_EQUIPOS.md); [15/15 previas](backend-test-results.md) | Reporte del responsable, no ejecucion independiente QA; resultados unitarios IoT por confirmar. |
| 2. Integracion | Core reporta 8/8 PASS en la misma actualizacion; [6/6 previas](backend-test-results.md). QA verifico smoke API [15/15](smoke-backend-159c724.json) | No sumar suites historicas; resultado final de pipeline por confirmar. |
| 3. E2E | [QA-01 Web](QA-01-web-sale-c6f2361.json) PASS, stock 50->49 y factura; [QA-02 API/MQTT](QA-02-climate-c6f2361.json), [UI](QA-02-web-followup-c6f2361.json), [rechazo](QA-02-web-sale-denied-c6f2361.json) PASS funcional/visual secuencial | QA-02 sensor simulado y validacion secuencial; QA-03 pendiente firma fisica. No declarar tres flujos automatizados aprobados. |
| 4. MQTT | QA-09 [ACL/TLS](QA-09-mqtt-acl-tls-c6f2361.json), [ingesta](QA-09-ingestion-c6f2361.json), [sesion](QA-09-session-c6f2361.json) PASS local | No sustituye prueba lector ni buffer del firmware real. |
| 5. Carga | QA-04 [k6](k6-concurrencia-0fdb2b82-5acf-4170-a4d9-010dd0b56847.json), [postcondiciones](k6-postconditions-0fdb2b82-5acf-4170-a4d9-010dd0b56847.json), [relectura](k6-readonly-retest-0fdb2b82-5acf-4170-a4d9-010dd0b56847.json): 30/5/25, p95 358.02 ms, stock cero | Aprobado local, no capacidad productiva; no repetir sobre lote agotado. |
| 6. Negativas | [QA-05/06/07 y tool directa](negative-auth-b659d8e7-3bc1-4c7a-b9dd-001b18ab5f47.json), [H-07 retest](retest-h07-159c724.json), [OTel integrado](retest-otel-c6f2361.json) | QA-08 conversacional pendiente: tool directa 403 no demuestra rechazo de inyeccion del prompt. |
| 7. Seguridad | [Gitleaks local](gitleaks-local-2026-12-29.json), [npm audit](npm-audit-2026-12-29.json), [Trivy integrado](trivy-backend-c6f2361-minimized.json): 0 criticos, 3 altos, 16 registros | Riesgo residual y Web/Movil pendientes; nuevo PR/CI por comprobar. Cero hallazgos locales no garantiza ausencia de secretos en todas las referencias remotas. |
| 8. Respaldo | [QA-10 integrado](QA-10-local-restore-dbeb70288d5648fcb3105b71b0d16df7.json): 8/8 etapas, 5/5 comparaciones, 36 tablas/142 filas | Restauracion local temporal con pg_dump/pg_restore; no reemplaza ejecucion final de scripts Ops ni datos analytics ausentes. |
| 9. Incidentes | [Registro H-01..H-08](../../reports/incidentes.md), [UI H-02](web-dashboard-c6f2361.json) | La guia requiere 4-6 bugs reales; distinguir defecto confirmado, remediacion de dependencias, observacion y pregunta de requisito. No inflar conteo ni inventar correcciones. |

Otras evidencias para la defensa: [Validacion Bizagi](Validacion_Bizagi_2026-12-29.png), [EXPLAIN del equipo Core](backend-explain-analyze.md), [tablero](web-dashboard-c6f2361-kpis.png), [Grafana consultas](retest-grafana-c6f2361.json), [venta OTLP](retest-sale-otel-followup-c6f2361.json). Mantener fechas y commits de cada registro, no presentar estas cifras como datos reales de la empresa.
