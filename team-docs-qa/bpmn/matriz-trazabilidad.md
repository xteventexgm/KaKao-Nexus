# Matriz de trazabilidad de procesos (borrador)

Fuente: DOC-04 §3.3 y DOC-03. Los beneficios son esperados, no resultados medidos.

| Identificador / AS-IS | Problema | Cambio TO-BE | Módulo/servicio | Beneficio esperado | KPI/meta | Verificación pendiente |
|---|---|---|---|---|---|---|
| P1-A: registrar clima en papel | Detección tardía de humedad/calor y merma | Monitoreo MQTT continuo; R-CLIM-01 pone lote en cuarentena | env-01, EMQX, ingesta, ERP | Evitar despachar cacao afectado | Integridad climática ≥98,5% | E2E excursión; log alerta y cuarentena |
| P1-B: compartir llave | Sin trazabilidad ni atribución de acceso | Huella física; tres fallos activan alerta/bloqueo | bio-01, reglas, auditoría | Seguridad auditable | Cumplimiento biométrico ≥95% | Evidencia hardware y audit_logs |
| P2-A: autorizar por mensajería | Ausencia de SoD y límite formal | Workflow para OC > USD 2.000 y firma biométrica | SCM, approvals, bio-01, audit | Mejor control interno | Ciclo aprobación ≤4 h | E2E firma; 403 autoaprobación |
| P2-B: recibir sin evidencia | Descuadres y conciliación tardía | Recepción móvil, QR y foto SHA-256 con actualización ERP | mobile, documents, SCM, ERP | Conciliación y evidencia digital | Exactitud inventario ≥98% | APK/recepción y kardex |
| P2-C: reposición reactiva | Quiebre de stock | R-OPS-04 tolva <20%; pronóstico ML y sugerencia | stock-01, ingesta, SCM, BI | Anticipar abastecimiento | OTIF ≥92% | Integración alerta/SCM y evaluación ML |

Nota: las fórmulas, comparadores y fuentes de cada KPI deberán contrastarse con el catálogo SQL de Auto 2; las metas no son valores observados.
