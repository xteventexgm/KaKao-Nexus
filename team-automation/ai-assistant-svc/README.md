# `team-automation/ai-assistant-svc/` — Asistente Gerencial con IA (Tool-Calling RBAC)

> **Estado actual:** **documentación base creada (sin código aún)**. Módulo de **Equipo 2 / Auto 2** alineado con [DOC-03 §5.4](../../team-docs-qa/planning/03_Guia_Equipo_Automatizacion_IoT_BI_IA_DevOps.pdf) y los contratos congelados de `team-core/backend` (`AiProxyService` + 5 endpoints `/api/v1/ai-tools/*`).

## Propósito
Microservicio desacoplado en el puerto **`8001`** (`POST /chat`) consumido exclusivamente a través del proxy con Circuit Breaker del backend NestJS (`POST /api/v1/ai/chat`). Responde consultas gerenciales **únicamente con cifras verificadas** devueltas por herramientas autorizadas, respetando el mismo RBAC y aislamiento de sede del usuario final.

## Documentación Base
- [AI_ASSISTANT_GUIDE.md](./docs/AI_ASSISTANT_GUIDE.md) — Qué tendrá/tiene, qué recibe, qué da y cómo funcionará por dentro (contrato `:8001`, 5 tools RBAC, capa `AiProvider` y los 6 riesgos IA).
- [PENDIENTES_Y_DEPENDENCIAS.md](./docs/PENDIENTES_Y_DEPENDENCIAS.md) — Tareas faltantes exclusivas de `ai-assistant-svc/` y dependencias de otros equipos.
