"""FastAPI app para `team-automation/ai-assistant-svc/` (puerto 8001).

Contrato exacto consumido por `team-core/backend` (`AiProxyService`), Web y Movil:
  * POST /chat  -> { "answer": str, "sources": list[dict], "data": dict }
  * Timeout upstream de Core: 4,000 ms (degradacion controlada 503).
"""

from __future__ import annotations

import json
import uuid
from contextlib import asynccontextmanager
from typing import Any

from fastapi import FastAPI, Header, HTTPException, Request
from pydantic import BaseModel, Field

from app.cache import ResponseCache, build_cache_key
from app.config import Settings, load_settings
from app.providers import AiProvider, MockDeterministicProvider, build_provider
from app.security import (
    detect_prompt_injection,
    estimate_tokens_and_cost,
    redact_sensitive,
    select_tools_for_question,
)
from app.telemetry import emit_ai_log
from app.tools_client import CoreAiToolsClient, ToolUpstreamError


class ChatRequest(BaseModel):
    question: str = Field(..., min_length=2, max_length=1000)
    site_id: str | None = Field(default=None, max_length=32)
    role: str = Field(default="GERENTE_SEDE", max_length=40)


class ChatResponse(BaseModel):
    answer: str
    sources: list[dict[str, Any]]
    data: dict[str, Any]


def create_app(
    settings: Settings | None = None,
    tools_client: CoreAiToolsClient | None = None,
    provider: AiProvider | None = None,
    cache: ResponseCache | None = None,
) -> FastAPI:
    cfg = settings or load_settings()
    client = tools_client or CoreAiToolsClient(cfg.backend_api_url, timeout_s=cfg.tool_timeout_s)
    llm_provider = provider or build_provider(cfg)
    resp_cache = cache or ResponseCache(cfg.redis_url, ttl_seconds=cfg.cache_ttl_seconds)

    @asynccontextmanager
    async def lifespan(_: FastAPI):
        emit_ai_log(cfg.otel_service_name, "INFO", "ai-assistant-svc iniciado", provider=llm_provider.name, port=cfg.port)
        yield
        await resp_cache.close()

    app = FastAPI(title="KAKAO NEXUS — AI Assistant Service", version="1.0.0", lifespan=lifespan)

    @app.get("/health/live")
    async def health_live() -> dict[str, Any]:
        return {"status": "ok", "service": cfg.otel_service_name, "provider": llm_provider.name}

    @app.get("/health/ready")
    async def health_ready() -> dict[str, Any]:
        redis_ok = await resp_cache.ping() if cfg.redis_url else None
        return {
            "status": "ready",
            "service": cfg.otel_service_name,
            "provider": llm_provider.name,
            "redis": "up" if redis_ok else ("disabled" if redis_ok is None else "degraded"),
        }

    @app.post("/chat", response_model=ChatResponse)
    async def chat(
        payload: ChatRequest,
        request: Request,
        authorization: str | None = Header(default=None),
        x_trace_id: str | None = Header(default=None),
    ) -> ChatResponse:
        trace_id = x_trace_id or str(uuid.uuid4())

        # 1. Exigir JWT del usuario final (nunca credenciales administrativas)
        if not authorization or not authorization.lower().startswith("bearer "):
            raise HTTPException(status_code=401, detail="Header Authorization Bearer requerido")

        # 2. Bloqueo anti prompt-injection (devuelve 200 seguro para no abrir el Circuit Breaker)
        blocked_reason = detect_prompt_injection(payload.question)
        if blocked_reason:
            emit_ai_log(
                cfg.otel_service_name,
                "WARN",
                "Consulta bloqueada por seguridad IA",
                trace_id=trace_id,
                role=payload.role,
                site_id=payload.site_id,
                reason=blocked_reason,
            )
            return ChatResponse(
                answer=(
                    "Solicitud bloqueada por la política de seguridad del Asistente IA "
                    "(posible inyección de instrucciones, SQL directo o solicitud de datos restringidos)."
                ),
                sources=[],
                data={"blocked": True, "reason": blocked_reason},
            )

        clean_question = redact_sensitive(payload.question)

        # 3. Revision de cache Redis (ahorro de costo y latencia)
        cache_key = build_cache_key(clean_question, payload.site_id, payload.role)
        cached = await resp_cache.get(cache_key)
        if cached:
            emit_ai_log(
                cfg.otel_service_name,
                "INFO",
                "Respuesta servida desde cache Redis",
                trace_id=trace_id,
                role=payload.role,
                site_id=payload.site_id,
                cache_hit=True,
            )
            return ChatResponse(**cached)

        # 4. Tool-Calling RBAC con passthrough exacto del JWT
        tool_names = select_tools_for_question(clean_question)
        tool_results: dict[str, Any] = {}
        sources: list[dict[str, Any]] = []
        merged_data: dict[str, Any] = {}

        for name in tool_names:
            try:
                res = await client.call_tool(
                    tool_name=name,
                    auth_header=authorization,
                    site_id=payload.site_id,
                    trace_id=trace_id,
                )
            except ToolUpstreamError as err:
                emit_ai_log(
                    cfg.otel_service_name,
                    "WARN",
                    "Tool-calling rechazado o fallido",
                    trace_id=trace_id,
                    tool=name,
                    status_code=err.status_code,
                    role=payload.role,
                    site_id=payload.site_id,
                )
                raise HTTPException(status_code=err.status_code, detail=err.detail)

            tool_results[name] = res
            src = res.get("source")
            if isinstance(src, dict):
                sources.append(src)
            data_val = res.get("data")
            if isinstance(data_val, dict):
                merged_data.update(data_val)
            else:
                merged_data[name] = data_val

        # 5. Generacion de respuesta con fallback determinista ante fallo del LLM externo
        used_provider = llm_provider.name
        try:
            answer = await llm_provider.generate(clean_question, tool_results, cfg.ai_max_tokens)
            if not answer:
                raise RuntimeError("Respuesta vacia del proveedor LLM")
        except Exception as exc:
            used_provider = "mock_fallback"
            emit_ai_log(
                cfg.otel_service_name,
                "WARN",
                "Fallback determinista activado por fallo/timeout de proveedor LLM",
                trace_id=trace_id,
                original_provider=llm_provider.name,
                error=type(exc).__name__,
            )
            answer = await MockDeterministicProvider().generate(clean_question, tool_results, cfg.ai_max_tokens)

        usage = estimate_tokens_and_cost(used_provider, json.dumps(tool_results, ensure_ascii=False), answer)
        emit_ai_log(
            cfg.otel_service_name,
            "INFO",
            "Consulta IA completada",
            trace_id=trace_id,
            provider=used_provider,
            role=payload.role,
            site_id=payload.site_id,
            tools=tool_names,
            cache_hit=False,
            **usage,
        )

        response_obj = {
            "answer": answer,
            "sources": sources,
            "data": merged_data,
        }
        await resp_cache.set(cache_key, response_obj)
        return ChatResponse(**response_obj)

    return app


app = create_app()
