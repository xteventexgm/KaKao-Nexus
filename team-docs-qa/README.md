# `team-docs-qa/` — Equipo 3: Arquitectura, Documentación, BPMN & QA

Guía completa: [DOC-04 — Guía Equipo Documentación, BPMN & QA (PDF)](./planning/04_Guia_Equipo_Documentacion_Arquitectura_BPM_QA.pdf)

## Coordinación con equipos

[Requerimientos a otros equipos, criterios e historial](docs/REQUERIMIENTOS_A_OTROS_EQUIPOS.md). Documento vivo de solicitudes de QA.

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

## Entregables de Docs/QA disponibles para revisión

| Entregable | Archivos |
|---|---|
| Seguimiento | [Control de los 15 entregables](planning/control-rubrica.md) · [Acta de revisión documental](planning/acta-revision-documental.md) · [Plan](planning/plan-entrega-equipo-3.md) |
| Arquitectura | [Índice de arquitectura y PNG](architecture/README.md) · [C4 contexto](architecture/c4-01-context.md) · [Contenedores](architecture/c4-02-containers.md) · [Componentes](architecture/c4-03-components.md) · [Despliegue](architecture/deployment-preliminar.md) · [ADR](architecture/adr/) |
| BPMN | [Modelos editables y PNG](bpmn/) · [Trazabilidad](bpmn/matriz-trazabilidad.md) |
| Datos | [DER public](data-model/der-public.md) · [Diccionario public](data-model/diccionario-public.md) · [Modelo IoT/BI preliminar](data-model/esquemas-iot-analytics.md) · [Catálogo KPI](data-model/catalogo-kpi.md) |
| Informes | [IoT](reports/informe-iot.md) · [Arquitectura/seguridad/OTel](reports/arquitectura-seguridad-otel.md) · [Gobernanza IA](reports/gobernanza-ia.md) · [Pruebas](reports/informe-pruebas.md) · [Hallazgos](reports/incidentes.md) |
| Manuales | [Instalación y despliegue](manuals/install-deploy.md) · [Ejecutivo](manuals/executive-guide.md) |
| QA | [Plan](qa/plan-pruebas.md) · [Entorno](qa/entorno-pruebas.md) · [Preparación local](qa/preparacion-local.md) · [Playwright](qa/e2e-playwright/README.md) · [k6](qa/load-k6/README.md) · [Negativas](qa/negative-auth/README.md) · [Evidencia](qa/evidence/README.md) |
| Defensa | [Guion y cambio inesperado](planning/guion-defensa.md) |

Los documentos son versiones preliminares basadas en el código, guías y reportes disponibles; no certifican funcionamiento. Validar con versión integrada antes de declarar aceptación.
