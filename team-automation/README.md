# `team-automation/` — Equipo 2: Automatización, IoT, BI/IA & DevOps

Guía completa: [DOC-03 — Guía Equipo Automatización (PDF)](../team-docs-qa/planning/03_Guia_Equipo_Automatizacion_IoT_BI_IA_DevOps.pdf)

## Estructura
- **`emqx/` (Auto 1):** Configuración EMQX 5.8 LTS (MQTT 5.0), autenticación por dispositivo, reglas ACL (`deny all` al final), TLS/MQTTS y LWT.
- **`iot-biometric-device/` (Auto 1):** Integración del **lector de huella dactilar físico real (`bio-01`)** — Camino A (ESP32 + UART) o Camino B (USB/Serial + cola offline SQLite). *Nunca transmitir imágenes crudas.*
- **`iot-simulators/` (Auto 1):** Simuladores `env-01..03` (clima), `door-01..02` (puerta), `stock-01` (tolva) y escenarios de caos (duplicado, fuera de rango, desconexión/recuperación tardía).
- **`iot-ingestion-svc/` (Auto 1):** Servicio desacoplado MQTT → validación → deduplicación Redis → TimescaleDB → 4 reglas dinámicas → RabbitMQ + WebSocket/SSE.
- **`bi-analytics/` (Auto 2):** Pipeline ETL/ELT estrella `analytics.*`, dashboards Metabase (≥ 3 drill-downs) y modelo predictivo (**MAE, RMSE, MAPE**).
- **`ai-assistant-svc/` (Auto 2):** Capa intercambiable `AiProvider` + Tool-Calling RBAC + logging de costos/tokens + mitigación de los 6 riesgos IA.
- **`ops/` (Auto 2):** Docker Compose, OpenTelemetry Collector + Grafana/Prometheus/Loki/Tempo, scripts `backup.sh`/`restore-test.sh` y despliegue Cloud HTTPS.

## Ramas sugeridas
`feat/iot-<componente>`, `feat/bi-<pipeline>`, `feat/ai-<tool>`, `feat/ops-<tarea>`
