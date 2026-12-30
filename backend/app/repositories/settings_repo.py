"""Repository for persistent application settings stored in SQLite."""

from __future__ import annotations

import json
from datetime import UTC, datetime
from typing import Any

from app.database.connection import Database


class SettingsRepository:
    """Key-value settings persistence backed by `app_settings`."""

    def __init__(self, db: Database) -> None:
        self._db = db

    def get_all(self) -> tuple[dict[str, Any], str | None]:
        values: dict[str, Any] = {}
        latest_updated: str | None = None

        with self._db.session() as conn:
            rows = conn.execute("SELECT key, value, updated_at FROM app_settings;").fetchall()
            for row in rows:
                raw_val = str(row["value"])
                try:
                    values[str(row["key"])] = json.loads(raw_val)
                except json.JSONDecodeError:
                    values[str(row["key"])] = raw_val
                ts = str(row["updated_at"])
                if latest_updated is None or ts > latest_updated:
                    latest_updated = ts

        return values, latest_updated

    def upsert_many(self, updates: dict[str, Any]) -> str:
        now = datetime.now(UTC).isoformat()
        with self._db.session() as conn:
            for key, value in updates.items():
                serialized = json.dumps(value)
                conn.execute(
                    """
                    INSERT INTO app_settings (key, value, updated_at)
                    VALUES (?, ?, ?)
                    ON CONFLICT(key) DO UPDATE SET
                        value = excluded.value,
                        updated_at = excluded.updated_at;
                    """,
                    (key, serialized, now),
                )
        return now
