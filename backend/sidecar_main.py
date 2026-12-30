"""Standalone PyInstaller sidecar entrypoint for VaaniFlow backend.

Runs FastAPI via Uvicorn bound strictly to loopback (127.0.0.1 by default).
Handles console=False frozen Windows execution safely (stdout/stderr may be None).
"""

from __future__ import annotations

import argparse
import os
import sys

import uvicorn


def _ensure_streams() -> None:
    if sys.stdout is None:
        sys.stdout = open(os.devnull, "w", encoding="utf-8")  # noqa: SIM115
    if sys.stderr is None:
        sys.stderr = open(os.devnull, "w", encoding="utf-8")  # noqa: SIM115


def main() -> None:
    _ensure_streams()

    parser = argparse.ArgumentParser(description="VaaniFlow Local Backend Sidecar")
    parser.add_argument("--host", default=os.environ.get("VAANIFLOW_HOST", "127.0.0.1"))
    parser.add_argument("--port", type=int, default=int(os.environ.get("VAANIFLOW_PORT", "8765")))
    parser.add_argument("--data-dir", default=os.environ.get("VAANIFLOW_DATA_DIR"))
    parser.add_argument(
        "--bundled-models-dir", default=os.environ.get("VAANIFLOW_BUNDLED_MODELS_DIR")
    )
    args = parser.parse_args()

    # Apply authoritative runtime paths before importing FastAPI config/app.
    if args.data_dir and args.data_dir.strip():
        os.environ["VAANIFLOW_DATA_DIR"] = args.data_dir.strip()
    if args.bundled_models_dir and args.bundled_models_dir.strip():
        os.environ["VAANIFLOW_BUNDLED_MODELS_DIR"] = args.bundled_models_dir.strip()
    os.environ.setdefault("VAANIFLOW_ENV", "production")

    from app.main import app

    # Enforce loopback-only binding in packaged sidecar
    host = args.host if args.host in ("127.0.0.1", "localhost", "::1") else "127.0.0.1"
    uvicorn.run(app, host=host, port=args.port, log_config=None, access_log=False)


if __name__ == "__main__":
    main()
