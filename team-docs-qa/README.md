# `team-docs-qa/` — Equipo 3: Arquitectura, Documentación, BPMN & QA

Guía completa: [DOC-04 — Guía Equipo Documentación, BPMN & QA (PDF)](./planning/04_Guia_Equipo_Documentacion_Arquitectura_BPM_QA.pdf)

## Estructura
- **`planning/`:** Los 4 documentos PDF maestros del proyecto (`DOC-01` a `DOC-04`).
- **`architecture/`:** Diagramas C4 (Contexto, Contenedores, Componentes), Diagrama de Despliegue y `adr/` (ADR-001 a ADR-006).
- **`bpmn/`:** 2 procesos críticos AS-IS y TO-BE en BPMN 2.0 (`.bpmn` + `.png`) y Matriz de Trazabilidad.
- **`data-model/`:** DER completo, diccionario de datos e índices críticos (`EXPLAIN ANALYZE`).
- **`reports/`:** Informe Técnico de IoT, Informe de Arquitectura/Seguridad/OWASP/OTel, Gobernanza de IA (6 riesgos) e Informe de Incidentes.
- **`manuals/`:** Manual de Instalación/Configuración/Despliegue y Manual Ejecutivo para Gerencia.
- **`qa/`:** Pruebas Playwright E2E (`e2e-playwright/`), carga k6 (`load-k6/`), autorización negativa (`negative-auth/`) y **`evidence/`** (capturas/logs reales de los 3 equipos).

## Ramas sugeridas
`docs/<entregable>`, `test/<suite>`
