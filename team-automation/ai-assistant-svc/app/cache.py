"""Cache Redis opcional para reducir costos/latencia con degradacion silenciosa."""

from __future__ import annotations

import hashlib
import json
from typing import Any

import redis.asyncio as aioredis


def build_cache_key(question: str, site_id: str | None, role: str) -> str:
    norm = " ".join(question.lower().strip().split())
    digest = hashlib.sha256(norm.encode("utf-8")).hexdigest()[:24]
    scope = site_id or "GLOBAL"
    return f"ai:chat:{role}:{scope}:{digest}"


class ResponseCache:
    def __init__(self, redis_url: str | None, ttl_seconds: int = 60) -> None:
        self._ttl = ttl_seconds
        self._client: aioredis.Redis | None = (
            aioredis.from_url(redis_url, decode_responses=True, socket_connect_timeout=1.0)
            if redis_url
            else None
        )

    async def get(self, key: str) -> dict[str, Any] | None:
        if not self._client:
            return None
        try:
            raw = await self._client.get(key)
            return json.loads(raw) if raw else None
        except Exception:
            return None

    async def set(self, key: str, value: dict[str, Any]) -> None:
        if not self._client:
            return
        try:
            await self._client.set(key, json.dumps(value), ex=self._ttl)
        except Exception:
            return

    async def ping(self) -> bool:
        if not self._client:
            return False
        try:
            return bool(await self._client.ping())
        except Exception:
            return False

    async def close(self) -> None:
        if self._client:
            await self._client.aclose()
