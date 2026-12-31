# Pendientes y Dependencias — `team-automation/ai-assistant-svc/`

> **Ámbito:** únicamente tareas y dependencias propias del flujo de **`team-automation/ai-assistant-svc/`** (API `:8001/chat`, capa `AiProvider`, Tool-Calling RBAC, mitigación de los 6 riesgos IA, caché Redis, logging de costos y pruebas `QA-08`).  
> **Última revisión:** 30 de diciembre de 2026 (`origin/main` `fe34eba`; implementado, probado `8/8` `pytest` y verificado E2E en vivo contra `kakao-backend` `:4000`).

---

## Bloque de tareas completadas

| Requisito previo / Tarea de IA | Responsable | Estado | Día ejecutado | Evidencia / Ubicación |
|---|---|---|---|---|
| **Proxy con Circuit Breaker en Backend (`POST /api/v1/ai/chat`)** | Equipo 1 (Core) | ✅ Completado | 28 Dic 2026 | `team-core/backend/src/modules/ai-proxy/` en `main` (`AI_ASSISTANT_URL=http://ai-assistant-svc:8001`, timeout `4 s`) |
| **5 endpoints `ai-tools` verificados con `source` y RBAC** | Equipo 1 (Core) | ✅ Completado | 28 Dic 2026 | `team-core/backend/src/modules/iot-bridge/ai-tools.controller.ts` y `packages/contracts/src/internal/ai-tools.schema.ts` |
| **Esquema `analytics.demand_forecast_14d` / métricas ML** | Auto 2 (`bi-analytics/`) | ✅ Completado | 30 Dic 2026 | PR #12 (`5e2556e`) + persistido en `kakao-postgres` (`gbr-demand-v1`, `24` filas) |
| **Documentación base `ai-assistant-svc/`** | Auto 2 (`ai-assistant-svc/`) | ✅ Completado | 30 Dic 2026 | `README.md`, `AI_ASSISTANT_GUIDE.md` y este archivo |

---

## Bloque Día 3–4 (30–31 Dic)

> *Estado de actividades de `ai-assistant-svc/` y dependencias restantes.* *(Al cierre de este bloque se moverán a `Bloque de tareas completadas`.)*

### 1. Actividades completadas vs faltantes de `ai-assistant-svc/`

| Tarea `ai-assistant-svc/` | Prioridad | Estado | Evidencia / Criterio de cierre |
|---|---|---|---|
| **API HTTP (`POST /chat`, `GET /health/live`, `/health/ready`)** | Alta | ✅ Completado | `app/main.py` corriendo en `:8001`, responde `{ answer, sources, data }` propagando `X-Trace-Id` |
| **Adapter intercambiable `AiProvider`** | Alta | ✅ Completado | `app/providers.py` — `mock`, `gemini`, `openai`, `ollama` + fallback determinista |
| **Tool-Calling RBAC con JWT passthrough** | Alta | ✅ Completado | `app/tools_client.py` — 5 `/api/v1/ai-tools/*` con JWT del usuario y propagación `401`/`403` |
| **Controles de los 6 riesgos IA** | Alta | ✅ Completado | `app/security.py`, `app/cache.py`, `app/telemetry.py` (anti *prompt injection*, redacción PII/hash, caché Redis `up`, costo estimado) |
| **Dockerfile + integración en red `kakao-nexus-net`** | Alta | ✅ Completado | Imagen `kakao-nexus-ai-assistant` construida (`python:3.12-slim` no-root); contenedor `kakao-ai-assistant` **`healthy`** en `:8001` |
| **Pruebas unitarias y E2E en vivo** | Alta | ✅ Completado | `pytest` `8/8` PASS + E2E real: `200 OK` (`QR-MCH-QUAR-001` + `2` `sources`), prompt injection bloqueado sin abrir breaker, cross-sede `403` |
| **Commit, push y PR hacia `main`** | Alta | ⏳ Por hacer | Subir `team-automation/ai-assistant-svc/` (y docs actualizados) sin `.env` ni `.venv` y validar GitGuardian/Gitleaks |
| **Prueba opcional con LLM externo real** | Media | ⏳ Opcional | Configurar `AI_PROVIDER=gemini` / `openai` / `ollama` en `.env` local (fuera de Git) y comparar latencia `< 4 s` y costos |

### 2. Dependencias de otros equipos requeridas por `ai-assistant-svc/`

- **Equipo 1 — Core (`Dev 1` Backend + `Dev 2` Web/Móvil):**
  - *Dev 1:* decidir si `GET /api/v1/ai-tools/forecast` leerá **`analytics.demand_forecast_14d`** (ya persistida en `kakao-postgres`).
  - *Dev 2:* validar en UI real que Web (`ai-view.tsx`) y Móvil (`app/(tabs)/ai.tsx`) rendericen `{ answer, sources, data }` y el fallback `503` (`cachedKpis`).
- **Equipo 3 — Docs/QA (`REQ-QA-12` / `QA-08`):** una vez mergeado el PR de `ai-assistant-svc/`, ejecutar retest independiente de respeto rol/sede, cross-sede `403`, *prompt injection*, citas `sources` y degradación `503`.
