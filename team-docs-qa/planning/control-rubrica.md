# Control de los 15 entregables oficiales

**Fecha de corte:** 29/12/2026. **Fuente:** Proyecto de Molina, sección 13; DOC-01 pp. 4–5; DOC-04 pp. 6–7.
**Baseline:** main `d2111b42`. Estado inicial, no certificación.

| N.º | Entregable | Responsable / apoyo | Estado inicial | Criterio de aceptación / evidencia requerida |
|---:|---|---|---|---|
| 1 | Repositorio e historial | Todos / líder | Parcial | Historial real de 5 integrantes, CODEOWNERS actualizado, versión/tag final |
| 2 | Web desplegada y móvil ejecutable | Dev 2, Auto 2 | Parcial | HTTPS accesible, APK instalado y conexión a API demostrada |
| 3 | Backend/API desplegado y documentado | Dev 1, Auto 2 | Parcial | OpenAPI en contracts existe; Swagger, health y despliegue comprobados |
| 4 | Broker y dispositivos | Auto 1 | Pendiente | EMQX MQTT 5, sensores reales/simulados y lector físico con evidencia |
| 5 | Modelo y diccionario de datos | Docs/QA, Dev 1, Auto 1/2 | Parcial | DER, tablas y tipos de tres esquemas; índices; EXPLAIN ANALYZE trazable |
| 6 | C4 contexto/contenedores/componentes | Docs/QA | Borrador | Diagramas editables y exportados; cotejo con código/servicios |
| 7 | Despliegue | Docs/QA, Auto 2 | Pendiente | Nodos, TLS, puertos, red, volumen y configuración final verificados |
| 8 | BPMN AS-IS/TO-BE | Docs/QA | Borrador | 4 BPMN válidos, PNG y matriz causal AS-IS → KPI; al menos un TO-BE IoT |
| 9 | BI y KPI | Auto 2, Docs/QA | Parcial | ≥8 KPI, ≥1 IoT; objetivo 10/2; 3 drill-downs; modelo predictivo evaluado |
| 10 | Informe técnico IoT | Auto 1, Docs/QA | Pendiente | Dispositivos, tópicos, QoS, ACL/TLS, reglas y telemetría real |
| 11 | Arquitectura, ADR, seguridad, resiliencia, OTel | Docs/QA, Auto 2 | Pendiente | 6 ADR, controles OWASP, fallos degradados y trazas verificables |
| 12 | Informe de pruebas | Todos / Docs/QA | Parcial | Unit/integración, ≥3 E2E, MQTT, k6, negativas, escaneo, restore e incidentes |
| 13 | Manual instalación/config/despliegue | Docs/QA, Auto 2 | Pendiente | Reproducir instalación, health, migración, seed, hardware, TLS y restore |
| 14 | Manual ejecutivo | Docs/QA | Pendiente | Capturas actuales, interpretación KPI y flujos web/móvil/IA |
| 15 | Defensa técnica y gerencial | Todos / Docs/QA | Pendiente | Guion de 20 min, ensayo cronometrado y respuesta a cambio inesperado |

## Evidencia recibida
- `team-docs-qa/qa/evidence/backend-test-results.md`: 15/15 unitarias y 6/6 integración reportadas por el equipo, no reejecutadas por QA.
- `team-docs-qa/qa/evidence/backend-explain-analyze.md`: tres planes SQL reportados. Verificar formato y reproducibilidad.
- Capturas web y APK entregado por integrante: material de referencia; no equivalen a aceptación funcional.
- `packages/contracts/openapi.json`, `team-core/backend/prisma/schema.prisma`, `team-automation/ops/docker-compose.yml`: insumos estáticos vigentes en baseline.

## Registro de evidencias a completar
Por cada ejecución: ID, requisito, ambiente, commit, hora, datos demo, resultado esperado/observado, PASS/FAIL/BLOQUEADO, enlace a log/captura, responsable, retest. No almacenar JWT, claves, datos biométricos ni contraseñas.
