# Gobernanza del asistente IA

**Versión 0.1 — controles objetivo y criterios de auditoría, 29/12/2026.** DOC-04 §4.2; ADR-005.

| Riesgo | Impacto | Mitigación exigida | Prueba / evidencia |
|---|---|---|---|
| Privacidad | Datos personales/biométricos al proveedor | Enviar solo métricas agregadas y códigos anónimos; excluir correos, huella y secretos | Revisar payload redactado y logs; ausencia de campos sensibles |
| Alucinación | Cifras o fechas inventadas | Tool-calling estricto con fuentes endpoint/timestamp | Comparar respuesta con consulta autorizada y datos reales; si no hay datos, declararlo |
| Sesgo | Sede mayor favorecida | Comparar porcentajes y denominadores; humana aprobación de OC | Preguntas equivalentes por sede; revisar criterios y decisión humana |
| Prompt injection | Exfiltración o acción no autorizada | RBAC servidor, JSON validado, tools permitidas; no SQL libre | QA-08 con gerente restringido y petición de otra sede; sin datos ajenos y log de bloqueo |
| Costo | Consumo de tokens descontrolado | Caché por ámbito, max_tokens, rate limit, ai_usage_logs | Repetir pregunta, comprobar hits y log costo/tokens, sin mezclar sedes |
| Dependencia proveedor | Caída externa en defensa | AiProvider intercambiable y degradación controlada | Fallo de proveedor autorizado, error claro/503, KPI de caché con fecha si disponible |

## Regla de uso gerencial
El asistente apoya decisiones, no sustituye al gerente. Toda OC, compra o liberación crítica conserva el flujo de aprobación y SoD. No permitir consultas fuera del rol ni delegar autorización al modelo. Registrar alcance, fecha de datos y fuente antes de usar una cifra; no confundir respuesta conversacional con evidencia.

## Auditoría
En baseline existe proxy Core y contratos internos de tools; UI web/móvil documentan degradación. Servicio IA final, proveedor, registro de uso y evidencia de prompt injection todavía no están validados. El 403 de una tool directa no demuestra, por sí solo, rechazo del prompt en el chat. Requerir el resultado extremo a extremo de la prueba QA-08, captura sin información ajena, respuesta y trace_id; log de tokens/costo y caída controlada. No usar credenciales de producción.
