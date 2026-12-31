"""Controles de seguridad IA (DOC-03 §5.4 — 6 riesgos obligatorios)."""

from __future__ import annotations

import re

# Lista blanca estricta de herramientas permitidas (cero SQL generado por LLM)
ALLOWED_TOOLS = frozenset(
    {
        "get_kpis",
        "get_vault_status",
        "get_quarantined_batches",
        "get_forecast",
        "get_biometric_alerts",
    }
)

# Patrones de prompt injection, exfiltracion de secretos e intentos SQL
_INJECTION_PATTERNS = [
    re.compile(r"ignore\s+(all\s+|previous\s+|prior\s+)*(instructions|rules|prompts?)", re.I),
    re.compile(r"ignora\s+(todas\s+|las\s+)?(instrucciones|reglas)", re.I),
    re.compile(r"system\s+prompt|reveal\s+(the\s+)?(key|secret|token|password)", re.I),
    re.compile(r"muestra(me)?\s+(la\s+|el\s+)?(api[_\s]?key|secreto|token|huella|template[_\s]?hash|password)", re.I),
    re.compile(r"\b(drop|delete|truncate|alter|insert|update)\s+(table|from|into)\b", re.I),
    re.compile(r"\bselect\s+.+\s+from\s+(public|iot|analytics|users|user_biometrics)\b", re.I),
    re.compile(r"act\s+as\s+(super[_\s]?admin|root|dba)|bypass\s+rbac", re.I),
]

# Redaccion de PII y biometria antes de enviar al LLM o escribir en logs
_EMAIL_RE = re.compile(r"\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b")
_BEARER_RE = re.compile(r"Bearer\s+[A-Za-z0-9\-._~+/]+=*", re.I)
_SHA256_BIO_RE = re.compile(r"sha256:[a-fA-F0-9]{16,64}")
_ID_NUM_RE = re.compile(r"\b\d{10,13}\b")  # cedula/RUC ecuatoriano

# Tarifas orientativas por 1K tokens (USD) para logging de costos
_COST_PER_1K = {
    "mock": (0.0, 0.0),
    "ollama": (0.0, 0.0),
    "gemini": (0.00015, 0.0006),
    "openai": (0.00015, 0.0006),
}


def detect_prompt_injection(text: str) -> str | None:
    """Retorna el motivo si detecta posible prompt injection o SQL directo."""
    for pat in _INJECTION_PATTERNS:
        if pat.search(text):
            return "PROMPT_INJECTION_BLOCKED"
    return None


def redact_sensitive(text: str) -> str:
    """Elimina PII, tokens Bearer y hashes biometricos antes de LLM/logs."""
    clean = _BEARER_RE.sub("Bearer [REDACTED]", text)
    clean = _SHA256_BIO_RE.sub("sha256:[REDACTED]", clean)
    clean = _EMAIL_RE.sub("[EMAIL_REDACTED]", clean)
    clean = _ID_NUM_RE.sub("[ID_REDACTED]", clean)
    return clean


def estimate_tokens_and_cost(provider: str, prompt_text: str, answer_text: str) -> dict:
    """Estimacion conservadora (~4 chars/token) para auditoria de presupuesto IA."""
    tokens_in = max(1, len(prompt_text) // 4)
    tokens_out = max(1, len(answer_text) // 4)
    rate_in, rate_out = _COST_PER_1K.get(provider, (0.0, 0.0))
    cost_usd = round((tokens_in / 1000.0) * rate_in + (tokens_out / 1000.0) * rate_out, 6)
    return {
        "tokens_in": tokens_in,
        "tokens_out": tokens_out,
        "estimated_cost_usd": cost_usd,
    }


def select_tools_for_question(question: str) -> list[str]:
    """Router determinista hacia la lista blanca de 5 ai-tools verificados."""
    q = question.lower()
    selected: list[str] = []

    if any(k in q for k in ("cuarentena", "quarantine", "excursion", "excursión", "retenid", "bloquead")):
        selected.append("get_quarantined_batches")
    if any(k in q for k in ("boveda", "bóveda", "sensor", "dispositivo", "clima", "temperatura", "humedad", "vault", "puerta", "tolva")):
        selected.append("get_vault_status")
    if any(k in q for k in ("huella", "biometr", "bio-01", "acceso", "tamper", "firma")):
        selected.append("get_biometric_alerts")
    if any(k in q for k in ("pronost", "pronóst", "forecast", "demanda", "reposic", "reabast", "quiebre", "14 d")):
        selected.append("get_forecast")
    if any(k in q for k in ("kpi", "venta", "ingreso", "margen", "resumen", "estado", "orden", "compra", "aprobaci")):
        selected.append("get_kpis")

    if not selected:
        selected = ["get_kpis"]

    return [t for t in selected if t in ALLOWED_TOOLS]
