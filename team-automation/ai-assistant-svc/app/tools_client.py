"""Cliente HTTP hacia los 5 `ai-tools` verificados de `team-core/backend`.

Regla de seguridad critica:
  * Reenvia EXACTAMENTE el header `Authorization: Bearer <jwt>` del usuario final.
  * Nunca usa credenciales administrativas ni ignora respuestas 403/401.
"""

from __future__ import annotations

from typing import Any

import httpx

from app.security import ALLOWED_TOOLS

TOOL_PATHS = {
    "get_kpis": "/ai-tools/kpis",
    "get_vault_status": "/ai-tools/vault-status",
    "get_quarantined_batches": "/ai-tools/quarantined-batches",
    "get_forecast": "/ai-tools/forecast",
    "get_biometric_alerts": "/ai-tools/biometric-alerts",
}


class ToolUpstreamError(Exception):
    def __init__(self, status_code: int, detail: str) -> None:
        super().__init__(detail)
        self.status_code = status_code
        self.detail = detail


class CoreAiToolsClient:
    def __init__(
        self,
        backend_api_url: str,
        timeout_s: float = 2.5,
        transport: httpx.AsyncBaseTransport | None = None,
    ) -> None:
        self._base_url = backend_api_url.rstrip("/")
        self._timeout_s = timeout_s
        self._transport = transport

    async def call_tool(
        self,
        tool_name: str,
        auth_header: str,
        site_id: str | None = None,
        trace_id: str | None = None,
    ) -> dict[str, Any]:
        if tool_name not in ALLOWED_TOOLS:
            raise ToolUpstreamError(400, f"Herramienta no autorizada: {tool_name}")

        url = f"{self._base_url}{TOOL_PATHS[tool_name]}"
        params = {"site_id": site_id} if site_id else {}
        headers = {"Authorization": auth_header}
        if trace_id:
            headers["X-Trace-Id"] = trace_id

        async with httpx.AsyncClient(timeout=self._timeout_s, transport=self._transport) as client:
            resp = await client.get(url, params=params, headers=headers)

        if resp.status_code in (401, 403):
            raise ToolUpstreamError(
                resp.status_code,
                f"Acceso denegado por RBAC/sede en {TOOL_PATHS[tool_name]}",
            )
        if resp.status_code >= 400:
            raise ToolUpstreamError(
                resp.status_code,
                f"Error upstream ({resp.status_code}) en {TOOL_PATHS[tool_name]}",
            )
        return resp.json()
