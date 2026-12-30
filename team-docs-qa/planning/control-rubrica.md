# Control de los 15 entregables oficiales

**Fecha de corte:** 29/12/2026. **Fuente:** Proyecto de Molina, sección 13; DOC-01 pp. 4–5; DOC-04 pp. 6–7.
**Baseline:** main `d2111b42`. Estado inicial, no certificación.

| N.º | Entregable | Responsable / apoyo | Estado inicial | Criterio de aceptación / evidencia requerida |
|---:|---|---|---|---|
| 1 | Repositorio e historial | Todos / líder | Parcial | Historial real de 5 integrantes, CODEOWNERS actualizado, versión/tag final |
| 2 | Web desplegada y móvil ejecutable | Dev 2, Auto 2 | Parcial | HTTPS accesible, APK instalado y conexión a API demostrada |
| 3 | Backend/API desplegado y documentado | Dev 1, Auto 2 | Parcial | OpenAPI en contracts existe; Swagger, health y despliegue comprobados |
| 4 | Broker y dispositivos | Auto 1 | Pendiente | EMQX MQTT 5, sensores reales/simulados y lector físico con evidencia |
| 5 | Modelo y diccionario de datos | Docs/QA, Dev 1, Auto 1/2 | Borrador | DER, tablas y tipos de tres esquemas; índices; EXPLAIN ANALYZE trazable |
| 6 | C4 contexto/contenedores/componentes | Docs/QA | Borrador | C4 niveles 1–3 en Markdown y PNG; revisión de servicios e integración pendientes |
| 7 | Despliegue | Docs/QA, Auto 2 | Borrador | Diagrama Markdown y PNG LAN/VPN y objetivo HTTPS; nodos/puertos/red/configuración final por confirmar |
| 8 | BPMN AS-IS/TO-BE | Docs/QA | Validado en Bizagi; aprobación funcional pendiente | 4 BPMN y PNG; matriz causal; Validar todo sin errores, advertencias ni sugerencias (29/12/2026); evidencia en qa/evidence. Pendiente cotejo con equipos. |
| 9 | BI y KPI | Auto 2, Docs/QA | Parcial | ≥8 KPI, ≥1 IoT; objetivo 10/2; 3 drill-downs; modelo predictivo evaluado |
| 10 | Informe técnico IoT | Auto 1, Docs/QA | Borrador | Dispositivos, tópicos, QoS, ACL/TLS, reglas y telemetría real |
| 11 | Arquitectura, ADR, seguridad, resiliencia, OTel | Docs/QA, Auto 2 | Borrador | 6 ADR, controles OWASP, fallos degradados y trazas verificables |
| 12 | Informe de pruebas | Todos / Docs/QA | Parcial | Unit/integración, ≥3 E2E, MQTT, k6, negativas, escaneo, restore e incidentes |
| 13 | Manual instalación/config/despliegue | Docs/QA, Auto 2 | Borrador | Reproducir instalación, health, migración, seed, hardware, TLS y restore |
| 14 | Manual ejecutivo | Docs/QA | Borrador | Capturas actuales, interpretación KPI y flujos web/móvil/IA |
| 15 | Defensa técnica y gerencial | Todos / Docs/QA | Borrador | Guion de 20 min, ensayo cronometrado y respuesta a cambio inesperado |

## Evidencia recibida
- `team-docs-qa/qa/evidence/backend-test-results.md`: 15/15 unitarias y 6/6 integración reportadas por el equipo, no reejecutadas por QA.
- `team-docs-qa/qa/evidence/backend-explain-analyze.md`: tres planes SQL reportados. Verificar formato y reproducibilidad.
- Capturas web y APK entregado por integrante: material de referencia; no equivalen a aceptación funcional.
- `packages/contracts/openapi.json`, `team-core/backend/prisma/schema.prisma`, `team-automation/ops/docker-compose.yml`: insumos estáticos vigentes en baseline.

## Registro de evidencias a completar
Por cada ejecución: ID, requisito, ambiente, commit, hora, datos demo, resultado esperado/observado, PASS/FAIL/BLOQUEADO, enlace a log/captura, responsable, retest. No almacenar JWT, claves, datos biométricos ni contraseñas.

## Actualización de integración (29/12/2026)

- Rama Docs/QA publicada; trabajo separado de main.
- Pruebas E2E y k6 pendientes de correcciones del backend y automatizaciones. Preparados scripts k6 y autorización negativa, sin ejecución.
- Entorno LAN/Radmin VPN acordado para pruebas; URL, fixture, acceso APK y despliegue final HTTPS todavía por confirmar.
- Ver `estado-integracion-2026-12-29.md` y `../qa/entorno-pruebas.md`.

## Avance de documentación y pruebas (29/12/2026, segundo bloque)

- Informes preliminares de IoT, arquitectura/seguridad/OTel, gobernanza IA (6 riesgos), pruebas e incidentes; manuales de instalación y ejecutivo; guion de defensa de 20 minutos.
- Catálogo de 10 KPI contrastado con fórmulas de Core y DOC-03; seis hallazgos/preguntas estáticas, pendientes de reproducción y resolución. No son seis incidentes confirmados.
- Modelo conceptual IoT/analytics añadido, pendiente DDL real. C4 PNG y diagrama de despliegue PNG se exportaron en el bloque siguiente.
- 3 escenarios Playwright preparados (acciones MQTT y firma física coordinadas manualmente); sintaxis revisada, no instalados ni ejecutados. El bloqueo IA conversacional, alertas/SCM y evidencia de auditoría requieren validación adicional.
- Manuales requieren capturas actuales, revisión de comandos en ambiente integrado y configuración definitiva HTTPS.
- No marcar ninguno de los 15 entregables como evaluado hasta tener evidencia verificable y aprobación de revisión.

## Avance del tercer bloque (29/12/2026)

- Cuatro exportaciones PNG de arquitectura/despliegue, revisadas visualmente, y generador local reproducible. Ver [arquitectura](../architecture/README.md).
- Revisión estructural automatizada: cuatro BPMN, ocho PNG, seis ADR y enlaces locales revisados; resultado OK. No equivale a la aprobación del modelador ni a pruebas funcionales.
- Preflight local ejecutado sin consultar sistema: Git/Node/npm/Python disponibles, Playwright no instalado y k6/Docker no detectados. Registro npm inaccesible desde esta sesión (DNS); instrucción de instalación en PowerShell normal. Ver [acta](acta-revision-documental.md).

## Actualización de herramientas QA (29/12/2026)

- Playwright 1.66.1 y Chromium 161.0.8219.4 instalados, lockfile y descubrimiento de tres flujos confirmados. Smoke de navegador con HTML local: OK. No se ejecutó ningún flujo del SIG; estado funcional continúa pendiente de integración.
- k6 aún no detectado; instalar herramienta y verificar versión sin ejecutar carga.


- Adenda: k6 2.4.0 instalado y versión comprobada por ruta absoluta; inspección local de configuración QA-04 exitosa. No hay carga ejecutada ni evidencia de 5/25 ventas.


- Actualizacion 29/12/2026 21:20:55 UTC-05:00: QA-04 k6 ejecutado y verificado en backend local Core 34fbf16, PASS funcional 30/5/25, stock final cero, p95 225.26 ms, kardex y facturas verificadas. Evidencias originales y retest en qa/evidence; informe de pruebas sigue parcial por los demas tipos requeridos.


- Actualizacion 29/12/2026 21:44:08 UTC-05:00: QA-01 E2E web PASS (1/3 casos obligatorios, Core 34fbf16 + web d2111b4). Stock 2 -> 1, venta, kardex y factura verificados. QA-02/03 requieren automatizacion y lector fisico. Informe sigue parcial.


- 29/12/2026 21:59:46 UTC-05:00: QA-12 parcial, npm audit de 4 lockfiles completado con evidencia de versiones y resultados; H-08 abierto. Gitleaks/Trivy y escaneo de version integrada pendientes.


- 29/12/2026 22:05:58 UTC-05:00: QA-10 respaldo/restauracion PASS en PostgreSQL/TimescaleDB local, 8/8 etapas, 5/5 comparaciones, 32 tablas/129 filas, limpieza confirmada. Evidencia JSON revisada. Regresion integrada pendiente.


- 2026-12-29 23:09:26 -05:00 : retest independiente Core 159c724 QA-01 Web d2111b4 PASS y QA-04 PASS, 30/5/25 y p95 234.44 ms. Evidencias completas de transacciones demo locales; QA-02/03 pendientes. H-07/H-06 API verificados, QA-12 incluye Gitleaks y Trivy backend (H-08 abierto). Observabilidad, BI, IoT y restore integrado pendientes. No confundir cobertura local con cumplimiento final de guia.
