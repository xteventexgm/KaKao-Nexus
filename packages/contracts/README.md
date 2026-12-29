# `packages/contracts/` — Contratos Compartidos (`@kakao-nexus/contracts`)

Fuente única de verdad entre **Equipo 1 (Core)**, **Equipo 2 (Automatización/IoT/BI/IA)** y **Equipo 3 (Docs/QA)**.

## Contenido (Congelado Día 2)
- `src/mqtt/`: esquemas Zod **`.strict()`** para MQTT 5.0:
  - `bio-01` (QoS 2, `sha256:` obligatorio, prohíbe imágenes/templates crudos)
  - `env-01..03` (clima, QoS 1)
  - `door-01..02` / `stock-01` (puerta/tolva, QoS 1)
  - `status` (LWT, QoS 0 retain) y `cmd` (QoS 1)
  - Constantes de tópicos `aureakakao/{sede}/{tipo}/{device_id}/{canal}` y QoS
- `src/events/`: esquemas Zod de eventos **WebSocket/SSE** (`telemetry.updated`, `alert.triggered`, `biometric.event`, `device.status`, `approval.updated`) y **RabbitMQ** (`erp.*`, `iot.*`, `scm.reorder.suggested`, `rules.updated`).
- `src/internal/`: contratos REST internos (`iot-bridge` y respuesta verificada con bloque `source` para `ai-tools`).
- `openapi.json`: especificación OpenAPI 3.1 generada automáticamente desde `team-core/backend` con `npm run openapi:export`.

## Compilación
```powershell
npm --prefix packages/contracts install
npm --prefix packages/contracts run build
```

> Cualquier cambio que rompa compatibilidad debe coordinarse en un PR revisado por Core + IoT + Docs/QA.
