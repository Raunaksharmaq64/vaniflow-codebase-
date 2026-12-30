"""Local API session token management and constant-time verification."""

from __future__ import annotations

import contextlib
import hmac
import os
import secrets
from pathlib import Path

from fastapi import Header, HTTPException, Request, status

from app.core.paths import get_session_token_path


def load_or_create_session_token(data_dir: Path, configured_token: str | None = None) -> str:
    """Return configured token or generate and atomically persist a strong random IPC token."""
    if configured_token and configured_token.strip():
        token = configured_token.strip()
    else:
        token = secrets.token_urlsafe(32)

    token_path = get_session_token_path(data_dir)
    token_path.parent.mkdir(parents=True, exist_ok=True)
    tmp_path = token_path.with_name(f"{token_path.name}.tmp.{os.getpid()}")
    try:
        tmp_path.write_text(token, encoding="utf-8")
        # Windows relies on user-profile ACLs under %LOCALAPPDATA%
        with contextlib.suppress(OSError):
            tmp_path.chmod(0o600)
        os.replace(tmp_path, token_path)
    finally:
        with contextlib.suppress(OSError):
            if tmp_path.exists():
                tmp_path.unlink()
    return token


def verify_token_value(expected: str, provided: str | None) -> bool:
    """Constant-time token comparison."""
    if not provided:
        return False
    return hmac.compare_digest(expected.encode("utf-8"), provided.encode("utf-8"))


async def require_session_token(
    request: Request,
    x_vaaniflow_token: str | None = Header(default=None, alias="X-VaaniFlow-Token"),
) -> None:
    """FastAPI dependency protecting sensitive local API endpoints."""
    expected: str = request.app.state.session_token
    if not verify_token_value(expected, x_vaaniflow_token):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or missing session token.",
        )
