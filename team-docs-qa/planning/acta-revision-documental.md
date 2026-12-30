# Acta de revisión documental y preparación QA

**Corte:** 29/12/2026. Revisión sobre la rama docs/qa-kevin, baseline de producto main d2111b42, que permanecía vigente en GitHub al momento de la consulta. Responsable: equipo 3. No sustituye aceptación de los 15 entregables.

## Verificación efectivamente ejecutada

| Artefacto | Resultado observado |
|---|---|
| P1 AS-IS | 10 nodos, 9 secuencias y 3 carriles |
| P1 TO-BE | 29 nodos, 25 secuencias y 3 carriles |
| P2 AS-IS | 9 nodos, 8 secuencias y 3 carriles |
| P2 TO-BE | 24 nodos, 24 secuencias y 4 carriles |
| Estructura BPMN | IDs, referencias, alcanzabilidad inicio/fin, carriles y BPMN DI de nodos/flujos comprobados |
| Exportaciones | 8 PNG con cabecera y tamaño válido; 4 PNG nuevos C4/despliegue revisados visualmente |
| ADR y navegación | 6 archivos ADR y enlaces locales del índice, manuales e informes verificados |
| Scripts QA | Sintaxis JS/Playwright, k6 y negativa comprobable con Node; sin instalar ni ejecutar tests integrados |
| Herramientas locales | Git, Python, Node v24.15.0, npm 11.12.1; k6 y Docker no detectados |
| Instalación Playwright | Pendiente; registry.npmjs.org devolvió ENOTFOUND desde sesión restringida |
| Conectividad / suite de pruebas | No ejecutada; no hay URL confirmada |

Comandos reproducibles desde raíz: python team-docs-qa/qa/validar-documentacion.py y team-docs-qa/qa/preflight.ps1. La revisión XML no valida XSD formal, semántica completa BPMN ni compatibilidad visual del modelador.

## Puertas de control antes de dar por terminado

| Puerta | Responsable(s) | Condición mínima |
|---|---|---|
| Revisión arquitectura y BPMN | Docs/QA + responsables | Aprobación de modelos y correspondencia con versión integrada |
| Modelo de datos | Dev 1, Auto 1/2 | DDL actual de tres esquemas, diccionario final e índices/planes SQL reproducibles |
| QA preflight | Líder + QA | URL, commit, fixtures, roles y permiso de ejecución; conexión APK |
| Pruebas core + integración | Dev 1/2 + QA | Repetir pruebas unitarias/integración si hubo cambios; E2E, negativas y k6 |
| Pruebas automatización | Auto 1/2 + QA | MQTT, huella física, BI/ML, chat IA y gobernanza con evidencias |
| Operación | Auto 2 + QA | HTTPS, TLS, seguridad y observabilidad, restore demostrado |
| Entrega | Todos + QA | Guía visual con capturas reales, incidentes cerrados o declarados, defensa ensayada y checklist completo |

Antes de actualizar documentación desde un nuevo main, revisar diff de API, migraciones, UI, contratos y Compose. No modificar carpetas ajenas. El líder revisa y decide el merge. Cualquier bloqueo se registra con responsable y evidencia; no inventar pruebas o porcentajes de cumplimiento.


## Adenda de verificación local (29/12/2026)

El integrante instaló Playwright desde su PowerShell normal y reportó descarga de Chromium y listado de 3 tests. QA comprobó lockfile (Playwright 1.66.1), reejecutó el listado y lanzó Chromium 161.0.8219.4 apuntando exclusivamente en la sesión de prueba a la caché de navegador ya instalada por el usuario. Una página HTML local respondió correctamente: smoke local OK. No se accedió a KAKAO NEXUS ni se ejecutaron los tres flujos E2E.


## Adenda de k6 (29/12/2026)

Ejecutable local Grafana k6 v2.4.0 verificado; PATH de máquina incluye el directorio de instalación. Inspección offline del script QA-04 con valores ficticios: 30 VU × 1 iteración, 90 s de duración máxima, umbrales exactos 30/5/25/0 y stock final cero. La configuración incluye p95; aún no se dispone de latencia medida. No se ejecutó carga ni se contactó al SIG.


## Cierre documental revisable (sin nueva prueba funcional) - 2026-12-30 16:03:33 -0500

Rama docs/qa-kevin, candidato local c6f2361, ocho ramas remotas sin diferencias respecto a referencias consultadas. C4 y despliegue local actualizados; informe de arquitectura/seguridad/OTel e incidentes ahora consolidan las pruebas reales ya registradas; indice de evidencias y guion de defensa actualizados. Version revisable por el lider segun meta del 01/01, no aceptacion final. No se modificaron ramas ajenas, no se iniciaron contenedores ni se repitieron pruebas sobre fixtures consumidos. Quedan pendientes los insumos oficiales del equipo, QA-03 y QA-08, Cloud y ensayo. Las fechas de la guia se mantienen. Agrupar el bloque en un commit y solicitar revision despues de publicarlo.
