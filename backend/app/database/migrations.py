"""Versioned SQL migration runner."""

from __future__ import annotations

import logging
import sys
from datetime import UTC, datetime
from pathlib import Path

from app.database.connection import Database

logger = logging.getLogger("vaaniflow.migrations")


def _resolve_default_migrations_dir() -> Path:
    if getattr(sys, "frozen", False) and hasattr(sys, "_MEIPASS"):
        return Path(sys._MEIPASS) / "migrations"  # type: ignore[attr-defined]
    return Path(__file__).resolve().parents[2] / "migrations"


DEFAULT_MIGRATIONS_DIR = _resolve_default_migrations_dir()


def run_migrations(db: Database, migrations_dir: Path | None = None) -> list[str]:
    """Apply pending *.sql migrations in deterministic lexical order."""
    target_dir = migrations_dir or DEFAULT_MIGRATIONS_DIR
    if not target_dir.exists():
        raise FileNotFoundError(f"Migrations directory not found: {target_dir}")

    applied_now: list[str] = []
    with db.session() as conn:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS schema_migrations (
                version TEXT PRIMARY KEY,
                applied_at TEXT NOT NULL
            );
            """
        )
        rows = conn.execute("SELECT version FROM schema_migrations;").fetchall()
        already_applied = {str(row["version"]) for row in rows}

        for sql_file in sorted(target_dir.glob("*.sql")):
            version = sql_file.stem
            if version in already_applied:
                continue
            script = sql_file.read_text(encoding="utf-8")
            # Run DDL + metadata insert inside a SAVEPOINT so failures roll back atomically
            # in SQLite (sqlite3.executescript issues an implicit COMMIT beforehand).
            statements = [
                stmt.strip()
                for stmt in script.split(";")
                if stmt.strip() and not all(
                    not line.strip() or line.strip().startswith("--")
                    for line in stmt.splitlines()
                )
            ]
            savepoint = f"vf_mig_{version}"
            conn.execute(f'SAVEPOINT "{savepoint}";')
            try:
                for statement in statements:
                    conn.execute(statement)
                conn.execute(
                    "INSERT INTO schema_migrations (version, applied_at) VALUES (?, ?);",
                    (version, datetime.now(UTC).isoformat()),
                )
                conn.execute(f'RELEASE SAVEPOINT "{savepoint}";')
            except Exception:
                conn.execute(f'ROLLBACK TO SAVEPOINT "{savepoint}";')
                conn.execute(f'RELEASE SAVEPOINT "{savepoint}";')
                raise
            applied_now.append(version)
            logger.info("Applied database migration %s", version)

    return applied_now
