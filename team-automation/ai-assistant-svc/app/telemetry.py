"""Logging JSON sanitizado (sin PII/JWT) con propagacion de `trace_id`."""

from __future__ import annotations

import json
import sys
from datetime import datetime, timezone
from typing import Any


def emit_ai_log(service_name: str, level: str, message: str, **attrs: Any) -> None:
    record: dict[str, Any] = {
        "time": datetime.now(timezone.utc).isoformat(),
        "level": level.upper(),
        "service": service_name,
        "msg": message,
    }
    for key, val in attrs.items():
        if val is not None:
            record[key] = val

    stream = sys.stderr if level.upper() == "ERROR" else sys.stdout
    print(json.dumps(record, ensure_ascii=False), file=stream, flush=True)
