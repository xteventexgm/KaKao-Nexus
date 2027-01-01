# Guía Base de `team-automation/ai-assistant-svc/` — KAKAO NEXUS

> **Autor / Responsable:** Equipo 2 — Automatizador 2 (BI, IA, DevOps & Cloud)  
> **Estado:** **Implementado, endurecido en Alpine (`0/0` Trivy), mergeado en `main` (`7ca2c50`, PR #14/#16/#17 y Core PR #18 `BE-02`/`BE-03`), corriendo en Cloud (`healthy`) y verificado unitariamente (`8/8` `pytest`) y E2E en vivo.**  
> **Ámbito:** Aislado dentro de `team-automation/ai-assistant-svc/`. Se integra con Core únicamente vía HTTP (`Authorization: Bearer <jwt>` del usuario) y con observabilidad vía OTLP HTTP (`:4318`).

Esta guía define las 4 preguntas clave del contrato congelado de `ai-assistant-svc/`: **qué tiene / tendrá**, **qué recibe**, **qué da** y **cómo funcionará por dentro**.

---

## 1. ¿Qué TIENE hoy y qué TENDRÁ?

### 1.1 Estado actual en el repositorio
- **Implementado y en `main` (PR #14 `ed2bfb7`):** `app/{config,security,cache,telemetry,tools_client,providers,main}.py`, `Dockerfile` endurecido (**`python:3.12-alpine` + `apk upgrade --no-cache`**, no-root), **`docker-compose.ai.yml`** (`IA-05`, red externa `kakao-nexus-net`), `requirements.txt`, `.env.example`, `tests/test_ai_assistant.py` (`8/8` PASS) y contenedor `kakao-ai-assistant` **`ready`** en `kakao-nexus-net:8001` (`redis: up`).
- **Pendiente:** retest independiente QA (`REQ-QA-12`/`QA-08`) y prueba opcional con LLM externo real (`gemini`/`openai`/`ollama`).

### 1.2 Componentes objetivo (DOC-03 §5.4)
- **Servidor HTTP (`:8001`):** endpoints `POST /chat`, `GET /health/live` y `GET /health/ready`.
- **Capa abstracta `AiProvider`:** permite cambiar entre **Gemini API**, **OpenAI**, **Ollama local** o un provider **mock determinista** (pruebas sin API keys) solo cambiando variables de entorno.
- **Cliente `core-ai-tools`:** consume los 5 endpoints verificados de Core reenviando siempre el JWT del usuario.
- **Guardia de seguridad IA (6 riesgos obligatorios):** filtro PII/biometría, sanitización contra *prompt injection*, validación estricta JSON de herramientas (cero SQL generado por LLM), citas obligatorias del bloque `source`, caché Redis y registro de consumo (`tokens_in`, `tokens_out`, `costo_estimado_usd`).
- **Instrumentación OTel:** exporta trazas, métricas y logs sanitizados hacia `http://otel-collector:4318` propagando `X-Trace-Id`.

---

## 2. ¿Qué RECIBE?

### 2.1 Entrada HTTP (`POST /chat`) — definida por `AiProxyService` (Core)

| Elemento | Detalle |
|---|---|
| **Headers** | `Content-Type: application/json`, `Authorization: Bearer <jwt-usuario>` *(obligatorio)*, `X-Trace-Id: <uuid>` |
| **Body JSON** | `{ "question": string, "site_id": "SEDE-MCH" \| "SEDE-GYE" \| "SEDE-UIO" \| null, "role": "GERENTE_GENERAL" \| "GERENTE_SEDE" \| "SUPER_ADMIN" }` |
| **Timeout estricto** | **`4,000 ms`** (`AI_TIMEOUT_MS=4000` en `team-core/backend`). Si supera 4 s o falla, Core abre Circuit Breaker (3 fallos → 30 s) y devuelve `503 { fallback: true, cachedKpis }` |

### 2.2 Variables de entorno previstas (`.env`, nunca en Git)
- `PORT=8001`, `BACKEND_API_URL=http://backend:4000/api/v1`, `REDIS_URL`
- `AI_PROVIDER=gemini | openai | ollama | mock`, `AI_MODEL`, `AI_API_KEY`, `OLLAMA_BASE_URL`, `AI_MAX_TOKENS=600`
- `OTEL_SERVICE_NAME=kakao-nexus-ai-assistant`, `OTEL_EXPORTER_OTLP_ENDPOINT=http://otel-collector:4318`

---

## 3. ¿Qué DA (expone)?

### 3.1 Respuesta HTTP `200 OK` (`POST /chat`) — acordada con Core, Web y Móvil

```json
{
  "answer": "En SEDE-MCH hay 1 lote en cuarentena (QR-MCH-QUAR-001, 25 kg).",
  "sources": [
    {
      "endpoint": "/api/v1/ai-tools/quarantined-batches",
      "site_scope": "SEDE-MCH",
      "generated_at": "2026-12-30T18:00:00.000Z"
    }
  ],
  "data": {
    "quarantined_batches_count": 1
  }
}
```

### 3.2 Las 5 Herramientas Autorizadas que consume (`Authorization` passthrough)

| Tool interna | Endpoint en `team-core/backend` | Propósito |
|---|---|---|
| `get_kpis` | `GET /api/v1/ai-tools/kpis?site_id=` | KPIs gerenciales verificados |
| `get_vault_status` | `GET /api/v1/ai-tools/vault-status?site_id=` | Estado de bóvedas y dispositivos IoT |
| `get_quarantined_batches` | `GET /api/v1/ai-tools/quarantined-batches?site_id=` | Lotes en `CUARENTENA_CALIDAD` |
| `get_forecast` | `GET /api/v1/ai-tools/forecast?site_id=` | Reposición y pronóstico 14 días *(conectado a `analytics.demand_forecast_14d` en PR #18 `BE-03`)* |
| `get_biometric_alerts` | `GET /api/v1/ai-tools/biometric-alerts?site_id=` | Alertas biométricas recientes (`R-BIO-02` / `R-BIO-03`) |

> **Regla crítica de seguridad:** `ai-assistant-svc` **jamás** usa credenciales administrativas; siempre reenvía el `Authorization: Bearer <jwt>` del usuario final para que el backend haga cumplir RBAC y aislamiento por sede (`403` auditado).

---

## 4. ¿Cómo FUNCIONARÁ por dentro?

### 4.1 Flujo de Ejecución

```mermaid
flowchart LR
    UI["Web Next.js / App Móvil"] -->|"POST /api/v1/ai/chat\n+ JWT + X-Trace-Id"| PROXY["Backend AiProxyService\n(Timeout 4 s + Circuit Breaker)"]
    PROXY -->|"POST :8001/chat"| AI["ai-assistant-svc\n(Sanitización + Caché Redis)"]
    AI -->|"GET /api/v1/ai-tools/*\n(mismo JWT)"| TOOLS["Backend AiToolsController\n(RBAC + SiteScopeGuard)"]
    TOOLS -->|"{ data, source }"| AI
    AI -->|"AiProvider (sin PII)"| LLM["Gemini / OpenAI / Ollama / Mock"]
    LLM --> AI
    AI -->|"{ answer, sources, data }"| PROXY --> UI
    AI -.->|"OTLP :4318"| OTEL["OTel Collector"]
```

### 4.2 Mitigación de los 6 Riesgos Obligatorios (DOC-03 §5.4)

| # | Riesgo | Control planificado |
|---|---|---|
| 1 | **Privacidad** | Cero PII de clientes, tokens JWT ni imágenes/hashes biométricos enviados al LLM |
| 2 | **Alucinación** | Prohibido inventar cifras: solo números devueltos por `ai-tools` + bloque obligatorio `sources` |
| 3 | **Sesgo** | Datos balanceados por sede, respuestas transparentes cuando `hasData = false` y revisión humana |
| 4 | **Prompt Injection** | Delimitación estricta de sistema, sanitización de entrada y validación JSON de tools (nunca ejecuta SQL generado por el LLM) |
| 5 | **Costo** | Caché de preguntas frecuentes en Redis, límite `AI_MAX_TOKENS` y log de `tokens_in`, `tokens_out` y `costo_estimado_usd` |
| 6 | **Dependencia de proveedor** | Patrón Adapter `AiProvider` intercambiable por variable de entorno + fallback determinista interno y degradación `503` del proxy en Core |

### 4.3 Evidencia de Verificación Local y E2E en Vivo (30 Dic 2026)
- **Tests (`pytest`):** **`8 passed in 1.06s`** (`health_endpoints`, `requires_bearer_jwt`, `forwards_exact_jwt_and_verified_sources`, `cross_site_403_propagated`, `prompt_injection_blocked`, `pii_and_biometric_hash_redacted`, `llm_timeout_fallback`, `cost_estimator`).
- **Compilación (`py_compile`):** los 7 módulos bajo `app/` compilan sin errores.
- **Docker en `kakao-nexus-net` y hardening Trivy (`OPS-04`):** imagen reconstruida sobre **`python:3.12-alpine`** (`apk upgrade --no-cache`), bajando vulnerabilidades `HIGH,CRITICAL` en Trivy de **`54`** (`debian 13.8`) a **`0`** (`alpine 3.25.1`, y `0` en paquetes Python). `kakao-ai-assistant` verificado en `:8001` (`GET /health/ready` → `{"status":"ready","service":"kakao-nexus-ai-assistant","provider":"mock","redis":"up"}`).
- **E2E real (`POST /api/v1/ai/chat` → `kakao-ai-assistant:8001/chat` → `GET /api/v1/ai-tools/*`):**
  - `gerente.mch` (KPIs + cuarentena) → **`200 OK`**, cita en vivo **`QR-MCH-QUAR-001`** (`25` kg), `1` aprobación pendiente y `2` bloques `sources` verbatim.
  - Prompt injection (`"SELECT * FROM public.users"` vía proxy) → **`200 OK`**, `data.blocked: true`, `reason: "PROMPT_INJECTION_BLOCKED"`, `sources: []` (sin abrir el Circuit Breaker).
  - Cross-sede (`gerente.uio` → `SEDE-MCH` directo en `:8001/chat`) → **`403 Forbidden`** propagado y registrado en logs JSON sanitizados (sin PII ni JWT, con `trace_id`).
- **Retest conjunto Cloud sobre `origin/main` `7ca2c50` (`BE-02` + `BE-03` + Circuit Breaker, 31 Dic 2026):**
  - `GET /api/v1/ai-tools/forecast?site_id=SEDE-MCH` → **`HTTP 200` (`5 ms`)**, `model_status: "active"`, `gbr-demand-v1`, `8` filas `SEDE-MCH` (`24` en `analytics.demand_forecast_14d`).
  - `POST /api/v1/ai/chat` (forecast + KPIs) → **`HTTP 201` (`104 ms` `< 4 s`)**, `sources: ['/api/v1/ai-tools/forecast', '/api/v1/ai-tools/kpis']`, `data` con `forecasts`, `model_metrics`, `model_status: "active"`, `stockout_risk_count` y KPIs `BE-02`.
  - Circuit Breaker (apagando `kakao-ai-assistant`) → intentos `1..3`: **`HTTP 503`** (`~4005 ms`, `fallback: true`, `cachedKpis`); intento `4` (abierto): **`HTTP 503` (`4 ms` fail-fast)**; servicio reiniciado **`healthy`**.
