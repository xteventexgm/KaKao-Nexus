# Pendientes y Dependencias — `team-automation/ai-assistant-svc/`

> **Ámbito:** únicamente tareas y dependencias propias del flujo de **`team-automation/ai-assistant-svc/`** (API `:8001/chat`, capa `AiProvider`, Tool-Calling RBAC, mitigación de los 6 riesgos IA, caché Redis, logging de costos y pruebas `QA-08`).  
> **Última revisión:** 30 de diciembre de 2026 (`origin/main` `231b2b3`; fase de documentación base, aún sin código).

---

## Bloque Base / Contratos (Día 1–2 — Constancia)

| Requisito previo para IA | Responsable | Estado Actual (30 Dic) | Evidencia / Ubicación | Pendiente |
|---|---|---|---|---|
| **Proxy con Circuit Breaker en Backend (`POST /api/v1/ai/chat`)** | Equipo 1 (Core) | ✅ Completado | `team-core/backend/src/modules/ai-proxy/` en `main` (`AI_ASSISTANT_URL=http://localhost:8001`, timeout `4 s`) | Nada |
| **5 endpoints `ai-tools` verificados con `source` y RBAC** | Equipo 1 (Core) | ✅ Completado | `team-core/backend/src/modules/iot-bridge/ai-tools.controller.ts` y `packages/contracts/src/internal/ai-tools.schema.ts` | Nada |
| **Esquema `analytics.demand_forecast_14d` / métricas ML** | Auto 2 (`bi-analytics/`) | ✅ Listo localmente | `team-automation/bi-analytics/sql/01_init_analytics_star_schema.sql` y `ml/train_forecast.py` | Integrar con `/ai-tools/forecast` o lectura controlada |
| **Documentación base `ai-assistant-svc/`** | Auto 2 (`ai-assistant-svc/`) | ✅ Completado | `README.md`, `AI_ASSISTANT_GUIDE.md` y este archivo | Implementar código |

---

## Tareas Faltantes para Implementar `ai-assistant-svc/`

### 1. Tareas propias de `ai-assistant-svc/`

| Tarea `ai-assistant-svc/` | Prioridad | Estado | Criterio de cierre |
|---|---|---|---|
| **API HTTP (`POST /chat`, `GET /health/live`, `/health/ready`)** | Alta | ⏳ Por hacer | Puerto `8001`, responde `{ answer, sources, data }` en `< 4 s` propagando `X-Trace-Id` |
| **Adapter intercambiable `AiProvider`** | Alta | ⏳ Por hacer | Soporte por variable de entorno para `gemini` / `openai` / `ollama` / `mock` (sin quemar API keys en pruebas) |
| **Tool-Calling RBAC con JWT passthrough** | Alta | ⏳ Por hacer | Conecta los 5 endpoints `/api/v1/ai-tools/*` reenviando siempre el `Authorization: Bearer <jwt>` del usuario (cero credenciales admin) |
| **Controles de los 6 riesgos IA** | Alta | ⏳ Por hacer | Sin PII/biometría, citas obligatorias `sources`, filtro anti *prompt injection*, cero SQL del LLM, caché Redis y log `tokens_in`/`tokens_out`/`costo_estimado` |
| **Dockerfile + integración red `kakao-nexus-net`** | Alta | ⏳ Por hacer | Imagen ligera sin secretos, healthcheck y telemetría OTLP hacia `http://otel-collector:4318` |
| **Pruebas unitarias y negativas** | Alta | ⏳ Por hacer | Tests de cross-sede (`403` propagado), *prompt injection* bloqueado, cita `source` obligatoria, timeout/degradación `503` |

### 2. Dependencias de otros equipos requeridas por `ai-assistant-svc/`

- **Equipo 1 — Core (`Dev 1` Backend + `Dev 2` Web/Móvil):**
  - *Dev 1:* decidir si `GET /api/v1/ai-tools/forecast` dejará de ser `placeholder_until_bi_analytics_pipeline` leyendo **`analytics.demand_forecast_14d`** (o confirmar si `ai-assistant-svc` leerá solo los 5 endpoints HTTP existentes).
  - *Dev 2:* validar que Web (`team-core/web/src/modules/ai/ai-view.tsx`) y Móvil (`app/(tabs)/ai.tsx`) rendericen `{ answer, sources, data }` y el fallback `503` (`cachedKpis`).
- **Auto 2 (`ops/`):** definir `AI_ASSISTANT_URL=http://ai-assistant-svc:8001` en el Compose integrado al levantar el servicio y verificar sus trazas/métricas en `otel-collector:4318`.
- **Equipo 3 — Docs/QA (`REQ-QA-12` / `QA-08`):** una vez implementado el servicio, ejecutar las pruebas independientes de respeto rol/sede, consulta cross-sede bloqueada, *prompt injection*, fuentes verificables y degradación controlada `503`.
