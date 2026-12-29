# Plan operativo de entrega anticipada — Equipo 3

**Responsable:** Kevin Román (Docs, Arquitectura, BPMN y QA)
**Inicio:** 29/12/2026. **Meta personal:** versión documental revisable el 01/01/2027, paquete de entrega integrado el 04/01/2027 a las 18:00.
**Cierre interno del proyecto:** 06/01/2027 11:30; entrega oficial 13:30.

## Baseline y reglas
- Repositorio: [KaKao-Nexus](https://github.com/xteventexgm/KaKao-Nexus). Referencia consultada: `main` en `d2111b42caf54750461bc5c1258ed882b5cd93e3` (29/12/2026).
- Rama de trabajo local: `docs/qa-kevin`, creada desde `main` el 29/12/2026. Subir contribuciones solo en esa rama, revisión y merge a main por el líder.
- Alcance exclusivo: `team-docs-qa/`. No modificar componentes de equipos 1/2.
- Estados: **BORRADOR** (modelo/documento inicial), **PENDIENTE** (insumo/ejecución), **EN REVISIÓN** (artefacto listo para revisión), **VERIFICADO** (resultado sustentado por evidencia y versión). No confundir existencia de código con prueba funcional.

## Calendario comprimido
| Fecha meta | Trabajo | Criterio de cierre |
|---|---|---|
| 29/12 | Baseline, control rúbrica, 2 AS-IS, C4 contexto/contenedores | Modelos editables y revisión de coherencia |
| 30/12 | 2 TO-BE, matriz trazabilidad, C4 componentes, DER/diccionario public, 6 ADR | Cruzar con contratos y solicitar ajustes a dueños |
| 31/12 | Informes arquitectura, IoT preliminar, gobernanza IA, manuales preliminares, preparar suites QA | Identificar qué falta sin declarar funcionalidades no verificadas |
| 01/01 | Consolidar versión para revisión; actualizar KPI, BI y predicción si hay evidencia | Enviar rama al líder y recoger observaciones |
| 02/01 | E2E, pruebas negativas y MQTT; revisar evidencia de equipos | Resultados con fechas, entorno, commit y códigos de respuesta |
| 03/01 | k6, despliegue, backup/restore; congelamiento 20:00 | Evidencias reales y tabla de incidentes |
| 04/01 | Cierre personal 18:00; integración de hallazgos, manuales finales | PR listo para aprobación del líder; bloqueos explícitos |
| 05/01 | Colchón para correcciones y ensayo | No agregar alcance; revisar 15 entregables |
| 06/01 | Solo contingencias antes de 11:30 | No depender de trabajo de última hora |

## Dependencias urgentes
1. Dev 1: confirmar schema final, RBAC y contratos; conservar `backend-test-results.md` y `backend-explain-analyze.md`.
2. Dev 2: URL web/API de pruebas, build móvil y conexión al entorno, capturas y salida de tests.
3. Auto 1: ACL, QoS, tópicos, logs de bio-01 real, reglas R-CLIM-01/R-BIO-02/R-BIO-03/R-OPS-04 y pruebas MQTT.
4. Auto 2: fórmulas SQL de KPI, 3 drill-downs Metabase, evaluación ML, IA con fuentes y rechazo de acceso, logs costo/OTel, escaneos, compose final y backup/restore.
5. Todos: evidencias sin secretos ni datos personales, versión/commit y entorno de ejecución. La QA final se ejecuta exclusivamente con datos demo/ambiente autorizado.

## Rutina diaria
Actualizar main local, incorporar cambios de main a la rama de Docs/QA sin modificar trabajo ajeno, revisar diferencias del esquema y contratos, registrar artefactos y evidencias y realizar commits pequeños (p. ej. `docs(bpmn): modelar procesos AS-IS`, `test(qa): verificar autorización negativa`). El líder revisa y decide el merge.
