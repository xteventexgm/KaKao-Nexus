"""Configuracion por variables de entorno para `ai-assistant-svc`."""

from __future__ import annotations

import os
from dataclasses import dataclass
from pathlib import Path

from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")


@dataclass(frozen=True)
class Settings:
    port: int
    backend_api_url: str
    tool_timeout_s: float
    llm_timeout_s: float
    redis_url: str | None
    cache_ttl_seconds: int
    ai_provider: str
    ai_model: str
    ai_api_key: str | None
    ollama_base_url: str
    ai_max_tokens: int
    otel_service_name: str
    otel_endpoint: str | None
    log_level: str


def load_settings() -> Settings:
    raw_key = os.getenv("AI_API_KEY")
    if raw_key and raw_key.startswith("CHANGE_ME"):
        raw_key = None

    raw_redis = os.getenv("REDIS_URL")
    if raw_redis and "CHANGE_ME" in raw_redis:
        raw_redis = None

    return Settings(
        port=int(os.getenv("PORT", "8001")),
        backend_api_url=os.getenv("BACKEND_API_URL", "http://localhost:4000/api/v1").rstrip("/"),
        tool_timeout_s=max(0.5, int(os.getenv("TOOL_TIMEOUT_MS", "2500")) / 1000.0),
        llm_timeout_s=max(0.5, int(os.getenv("LLM_TIMEOUT_MS", "2800")) / 1000.0),
        redis_url=raw_redis,
        cache_ttl_seconds=int(os.getenv("CACHE_TTL_SECONDS", "60")),
        ai_provider=os.getenv("AI_PROVIDER", "mock").strip().lower(),
        ai_model=os.getenv("AI_MODEL", "gemini-2.5-flash").strip(),
        ai_api_key=raw_key,
        ollama_base_url=os.getenv("OLLAMA_BASE_URL", "http://localhost:11434").rstrip("/"),
        ai_max_tokens=int(os.getenv("AI_MAX_TOKENS", "600")),
        otel_service_name=os.getenv("OTEL_SERVICE_NAME", "kakao-nexus-ai-assistant"),
        otel_endpoint=os.getenv("OTEL_EXPORTER_OTLP_ENDPOINT"),
        log_level=os.getenv("LOG_LEVEL", "INFO").upper(),
    )
