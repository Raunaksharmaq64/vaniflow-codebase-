"""Platform-appropriate application data directory helpers."""

from __future__ import annotations

import os
import sys
from pathlib import Path

APP_DIR_NAME = "VaaniFlow"


def normalize_local_path(path: Path | str) -> Path:
    """Strip Windows extended-length verbatim prefixes (`\\\\?\\`, `\\\\?\\UNC\\`).

    Rust/Tauri `resource_dir()` returns canonicalized `\\\\?\\` paths on Windows,
    which CTranslate2's native C++ loader cannot open (`Unable to open file 'model.bin'`).
    """
    raw = str(path)
    if raw.startswith("\\\\?\\UNC\\"):
        raw = "\\\\" + raw[8:]
    elif raw.startswith("\\\\?\\"):
        raw = raw[4:]
    return Path(raw).expanduser().resolve()


def resolve_data_dir(override: Path | None = None) -> Path:
    """Resolve the writable OS app data directory without storing data in the repo."""
    if override is not None:
        target = Path(override).expanduser().resolve()
    elif sys.platform == "win32":
        local_app_data = os.environ.get("LOCALAPPDATA")
        base = Path(local_app_data) if local_app_data else Path.home() / "AppData" / "Local"
        target = base / APP_DIR_NAME
    elif sys.platform == "darwin":
        target = Path.home() / "Library" / "Application Support" / APP_DIR_NAME
    else:
        xdg = os.environ.get("XDG_DATA_HOME")
        base = Path(xdg) if xdg else Path.home() / ".local" / "share"
        target = base / APP_DIR_NAME.lower()

    target.mkdir(parents=True, exist_ok=True)
    return target


def get_database_path(data_dir: Path) -> Path:
    return data_dir / "vaaniflow.db"


def get_session_token_path(data_dir: Path) -> Path:
    return data_dir / "session.token"


def get_models_dir(data_dir: Path) -> Path:
    """Application-managed local directory for downloaded STT models (never in repo)."""
    target = data_dir / "models"
    target.mkdir(parents=True, exist_ok=True)
    return target
