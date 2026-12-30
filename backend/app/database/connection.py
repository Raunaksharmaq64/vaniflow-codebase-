"""SQLite connection management with reliability PRAGMAs."""

from __future__ import annotations

import sqlite3
from collections.abc import Iterator
from contextlib import contextmanager
from pathlib import Path


class Database:
    """Lightweight SQLite manager using standard library sqlite3."""

    def __init__(self, db_path: Path) -> None:
        self.db_path = Path(db_path)
        self.db_path.parent.mkdir(parents=True, exist_ok=True)

    def connect(self) -> sqlite3.Connection:
        conn = sqlite3.connect(self.db_path, timeout=5.0, check_same_thread=False)
        conn.row_factory = sqlite3.Row
        conn.execute("PRAGMA foreign_keys = ON;")
        conn.execute("PRAGMA busy_timeout = 5000;")
        conn.execute("PRAGMA journal_mode = WAL;")
        conn.execute("PRAGMA synchronous = NORMAL;")
        return conn

    @contextmanager
    def session(self) -> Iterator[sqlite3.Connection]:
        conn = self.connect()
        try:
            yield conn
            conn.commit()
        except Exception:
            conn.rollback()
            raise
        finally:
            conn.close()

    def ping(self) -> bool:
        """Verify database connectivity."""
        try:
            with self.session() as conn:
                conn.execute("SELECT 1;").fetchone()
            return True
        except sqlite3.Error:
            return False

    def get_applied_migrations(self) -> list[str]:
        try:
            with self.session() as conn:
                rows = conn.execute(
                    "SELECT version FROM schema_migrations ORDER BY version ASC;"
                ).fetchall()
                return [str(row["version"]) for row in rows]
        except sqlite3.Error:
            return []
