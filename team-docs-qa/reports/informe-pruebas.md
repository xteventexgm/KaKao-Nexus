# Informe de pruebas y evidencia

**Corte 29/12/2026 — versión preliminar.** Alcance: nueve tipos obligatorios de DOC-04 §5. QA no ha ejecutado pruebas contra el ambiente integrado.

| Tipo | Estado | Evidencia / siguiente acción |
|---|---|---|
| Unitarias | Reportadas por Dev 1 | 15/15 según [reporte de backend](../qa/evidence/backend-test-results.md); repetir en versión final, cubrir umbrales |
| Integración | Reportadas por Dev 1 | 6/6 mismo reporte, revisar OC, cuarentena y transacción |
| E2E Playwright | Pendiente | Venta, excursión y OC biométrica en entorno demo |
| MQTT | Pendiente | QoS, ACL, LWT, buffer / reconexión con Auto 1 |
| Carga | Script preparado | [k6](../qa/load-k6/README.md); 30 -> 5/25 y p95, stock final cero |
| Negativa | Script preparado | [RBAC/SoD](../qa/negative-auth/README.md); chat injection aparte |
| Escaneo | Pendiente | Gitleaks, npm audit y Trivy final |
| Backup/restore | Pendiente | Comparar conteos y consultas en BD temporal; solicitar salida Auto 2 |
| Incidentes | Inspección iniciada | [hallazgos](incidentes.md); reproducir, corregir, retest |

Los reportes de terceros no se presentan como pruebas propias. No extrapolar los resultados de 20 intentos del backend al caso de 30 de k6. Preflight y seguridad: [entorno QA](../qa/entorno-pruebas.md). Cada prueba deberá ir con commit, ambiente, hora, fixture, resultado esperado y observado, estado REAL, responsable y evidencia redactada.

## Resumen para cierre
Todavía no hay fundamento para declarar aprobación global. Registrar el número de pruebas ejecutadas, aprobadas, fallidas y bloqueadas únicamente al cerrar las ejecuciones reales. La métrica de cobertura debe usar casos definidos como denominador y las pruebas aprobadas como numerador independiente; el éxito de una suite no compensa otra bloqueada.
