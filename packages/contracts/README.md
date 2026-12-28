# `packages/contracts/` — Contratos Compartidos

Fuente única de verdad entre **Equipo 1 (Core)**, **Equipo 2 (Automatización/IoT/BI/IA)** y **Equipo 3 (Docs/QA)**.

## Contenido esperado (congelar Día 2 — 12:00)
- `src/events/`: esquemas JSON/Zod de eventos RabbitMQ y WebSocket (`telemetry.updated`, `alert.triggered`, `biometric.event`, `device.status`).
- `src/mqtt/`: esquemas de payloads MQTT 5.0 (`bio-01`, `env-01..03`, `door-01..02`, `stock-01`).
- `openapi.json`: exportación automática de Swagger/OpenAPI 3.1 generada por `team-core/backend`.

> Cualquier cambio que rompa compatibilidad debe coordinarse en un PR revisado por Core + IoT + Docs/QA.
