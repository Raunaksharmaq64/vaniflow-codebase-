"""Structured logging with automatic secret redaction."""

from __future__ import annotations

import json
import logging
import re
import sys
from datetime import UTC, datetime
from typing import Any

REDACTED = "[REDACTED]"

_SECRET_PATTERNS: tuple[re.Pattern[str], ...] = (
    re.compile(r"(?i)(bearer\s+)([A-Za-z0-9._-]+)"),
    re.compile(
        r"(?i)(api[_-]?key|token|secret|password|authorization|x-vaaniflow-token)"
        r"(\s*[:=]\s*['\"]?)([^\s'\",;}]+)"
    ),
    re.compile(r"\b(gsk_[A-Za-z0-9_-]{10,})\b"),
    re.compile(r"\b(AIza[A-Za-z0-9_-]{10,})\b"),
    re.compile(r"\b(sk-[A-Za-z0-9_-]{10,})\b"),
)


def redact_secrets(text: str) -> str:
    """Redact known secret/token patterns from free-form log strings."""
    result = text
    for pattern in _SECRET_PATTERNS:
        if pattern.groups == 3:
            result = pattern.sub(rf"\1\2{REDACTED}", result)
        elif pattern.groups == 2:
            result = pattern.sub(rf"\1{REDACTED}", result)
        else:
            result = pattern.sub(REDACTED, result)
    return result


class RedactingJsonFormatter(logging.Formatter):
    """Lightweight JSON log formatter that redacts secrets."""

    def format(self, record: logging.LogRecord) -> str:
        payload: dict[str, Any] = {
            "timestamp": datetime.now(UTC).isoformat(),
            "level": record.levelname,
            "logger": record.name,
            "message": redact_secrets(record.getMessage()),
        }
        if record.exc_info:
            payload["exception"] = redact_secrets(self.formatException(record.exc_info))
        return json.dumps(payload, ensure_ascii=False)


def configure_logging(level: str = "INFO") -> None:
    """Configure root logger for VaaniFlow backend."""
    root = logging.getLogger("vaaniflow")
    root.setLevel(getattr(logging, level.upper(), logging.INFO))
    root.handlers.clear()

    handler = logging.StreamHandler(sys.stdout)
    handler.setFormatter(RedactingJsonFormatter())
    root.addHandler(handler)
    root.propagate = False
