# `team-automation/ai-assistant-svc/` — Asistente Gerencial con IA (Tool-Calling RBAC)

> **Estado actual:** **implementado y verificado unitariamente (`8/8` tests `pytest` en verde)**. Módulo de **Equipo 2 / Auto 2** alineado con [DOC-03 §5.4](../../team-docs-qa/planning/03_Guia_Equipo_Automatizacion_IoT_BI_IA_DevOps.pdf) y los contratos congelados de `team-core/backend` (`AiProxyService` + 5 endpoints `/api/v1/ai-tools/*`).

## Estructura
- `app/main.py` — API FastAPI (`:8001`): `POST /chat`, `GET /health/live`, `GET /health/ready`.
- `app/providers.py` — Patrón Adapter **`AiProvider`** (`mock`, `gemini`, `openai`, `ollama`) con fallback determinista.
- `app/tools_client.py` — Cliente HTTP `CoreAiToolsClient` con **JWT passthrough exacto** y propagación de `401`/`403` + `X-Trace-Id`.
- `app/security.py` — Lista blanca estricta de 5 tools, bloqueo *prompt injection*/SQL, redacción PII/biometría y estimador de tokens/costo.
- `app/cache.py` — Caché Redis opcional (`ai:chat:{role}:{scope}:{hash}`) con degradación silenciosa.
- `app/telemetry.py` — Logs JSON sanitizados correlacionados por `trace_id`.
- `Dockerfile` — Imagen `python:3.12-slim` no-root con healthcheck nativo Python (sin `curl`).
- `tests/test_ai_assistant.py` — `8` pruebas unitarias y de seguridad.

## Inicio Rápido

```powershell
python -m venv team-automation/ai-assistant-svc/.venv
team-automation/ai-assistant-svc/.venv/Scripts/pip install -r team-automation/ai-assistant-svc/requirements.txt

# Pruebas unitarias y seguridad (6 riesgos IA)
$env:PYTHONPATH = "team-automation/ai-assistant-svc"
team-automation/ai-assistant-svc/.venv/Scripts/pytest team-automation/ai-assistant-svc/tests -v -p no:cacheprovider

# Arranque local (modo mock sin API key)
Copy-Item team-automation/ai-assistant-svc/.env.example team-automation/ai-assistant-svc/.env
team-automation/ai-assistant-svc/.venv/Scripts/uvicorn app.main:app --app-dir team-automation/ai-assistant-svc --port 8001
```

## Documentación Detallada
- [AI_ASSISTANT_GUIDE.md](./docs/AI_ASSISTANT_GUIDE.md) — Qué tiene, qué recibe, qué da y cómo funciona por dentro (+ evidencia real).
- [PENDIENTES_Y_DEPENDENCIAS.md](./docs/PENDIENTES_Y_DEPENDENCIAS.md) — Tareas restantes de integración/QA exclusivas de `ai-assistant-svc/`.
