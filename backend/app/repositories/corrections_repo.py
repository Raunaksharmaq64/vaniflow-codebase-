"""SQLite repository for user-approved correction rules and app writing modes (Phase 4)."""

from __future__ import annotations

import sqlite3
import uuid
from datetime import UTC, datetime
from typing import Any

from app.database.connection import Database


class DuplicateRuleError(ValueError):
    """Raised when inserting a correction rule that already exists for that language."""


class CorrectionsRepository:
    """Parameterized CRUD for `correction_rules` and `app_mode_mappings`."""

    def __init__(self, db: Database) -> None:
        self._db = db

    def list_rules(
        self,
        *,
        language: str | None = None,
        enabled_only: bool = False,
    ) -> list[dict[str, Any]]:
        conditions: list[str] = []
        params: list[Any] = []
        if language and language.strip():
            conditions.append("language = ?")
            params.append(language.strip())
        if enabled_only:
            conditions.append("enabled = 1")

        where_clause = f"WHERE {' AND '.join(conditions)}" if conditions else ""
        with self._db.session() as conn:
            rows = conn.execute(
                f"""
                SELECT * FROM correction_rules
                {where_clause}
                ORDER BY enabled DESC, priority ASC, wrong_phrase COLLATE NOCASE ASC;
                """,
                tuple(params),
            ).fetchall()
        return [self._rule_to_dict(r) for r in rows]

    def get_rule(self, rule_id: str) -> dict[str, Any] | None:
        with self._db.session() as conn:
            row = conn.execute(
                "SELECT * FROM correction_rules WHERE id = ?;",
                (rule_id,),
            ).fetchone()
            return self._rule_to_dict(row) if row else None

    def create_rule(
        self,
        *,
        wrong_phrase: str,
        preferred_text: str,
        language: str = "hi-en",
        case_sensitive: bool = False,
        priority: int = 100,
        enabled: bool = True,
    ) -> dict[str, Any]:
        wrong = wrong_phrase.strip()
        pref = preferred_text.strip()
        lang = language.strip() or "hi-en"
        if not wrong or not pref:
            raise ValueError("Both wrong_phrase and preferred_text are required.")

        rule_id = f"cr-{uuid.uuid4().hex[:16]}"
        now = datetime.now(UTC).isoformat()
        try:
            with self._db.session() as conn:
                conn.execute(
                    """
                    INSERT INTO correction_rules (
                        id, wrong_phrase, preferred_text, language,
                        case_sensitive, priority, enabled, created_at, updated_at
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?);
                    """,
                    (
                        rule_id,
                        wrong,
                        pref,
                        lang,
                        1 if case_sensitive else 0,
                        int(priority),
                        1 if enabled else 0,
                        now,
                        now,
                    ),
                )
        except sqlite3.IntegrityError as exc:
            raise DuplicateRuleError(
                f"Correction rule '{wrong}' already exists for language '{lang}'."
            ) from exc
        return self.get_rule(rule_id) or {}

    def update_rule(
        self,
        rule_id: str,
        *,
        wrong_phrase: str | None = None,
        preferred_text: str | None = None,
        language: str | None = None,
        case_sensitive: bool | None = None,
        priority: int | None = None,
        enabled: bool | None = None,
    ) -> dict[str, Any] | None:
        current = self.get_rule(rule_id)
        if not current:
            return None

        new_wrong = wrong_phrase.strip() if wrong_phrase is not None else current["wrong_phrase"]
        new_pref = (
            preferred_text.strip() if preferred_text is not None else current["preferred_text"]
        )
        new_lang = language.strip() if language is not None else current["language"]
        new_cs = case_sensitive if case_sensitive is not None else current["case_sensitive"]
        new_prio = int(priority) if priority is not None else current["priority"]
        new_enabled = enabled if enabled is not None else current["enabled"]

        if not new_wrong or not new_pref:
            raise ValueError("Both wrong_phrase and preferred_text must be non-empty.")

        now = datetime.now(UTC).isoformat()
        try:
            with self._db.session() as conn:
                conn.execute(
                    """
                    UPDATE correction_rules
                    SET wrong_phrase = ?, preferred_text = ?, language = ?,
                        case_sensitive = ?, priority = ?, enabled = ?, updated_at = ?
                    WHERE id = ?;
                    """,
                    (
                        new_wrong,
                        new_pref,
                        new_lang,
                        1 if new_cs else 0,
                        new_prio,
                        1 if new_enabled else 0,
                        now,
                        rule_id,
                    ),
                )
        except sqlite3.IntegrityError as exc:
            raise DuplicateRuleError(
                f"Correction rule '{new_wrong}' already exists for language '{new_lang}'."
            ) from exc
        return self.get_rule(rule_id)

    def delete_rule(self, rule_id: str) -> bool:
        with self._db.session() as conn:
            cur = conn.execute("DELETE FROM correction_rules WHERE id = ?;", (rule_id,))
            return cur.rowcount > 0

    def list_app_modes(self) -> list[dict[str, Any]]:
        with self._db.session() as conn:
            rows = conn.execute(
                """
                SELECT app_name, writing_mode, updated_at
                FROM app_mode_mappings
                ORDER BY app_name ASC;
                """
            ).fetchall()
        return [
            {
                "app_name": str(r["app_name"]),
                "writing_mode": str(r["writing_mode"]),
                "updated_at": str(r["updated_at"]),
            }
            for r in rows
        ]

    def set_app_mode(self, app_name: str, writing_mode: str) -> dict[str, Any]:
        name = app_name.strip().lower()
        mode = writing_mode.strip().lower()
        if not name or not mode:
            raise ValueError("app_name and writing_mode are required.")
        now = datetime.now(UTC).isoformat()
        with self._db.session() as conn:
            conn.execute(
                """
                INSERT INTO app_mode_mappings (app_name, writing_mode, updated_at)
                VALUES (?, ?, ?)
                ON CONFLICT(app_name) DO UPDATE SET
                    writing_mode = excluded.writing_mode,
                    updated_at = excluded.updated_at;
                """,
                (name, mode, now),
            )
        return {"app_name": name, "writing_mode": mode, "updated_at": now}

    def delete_app_mode(self, app_name: str) -> bool:
        name = app_name.strip().lower()
        with self._db.session() as conn:
            cur = conn.execute("DELETE FROM app_mode_mappings WHERE app_name = ?;", (name,))
            return cur.rowcount > 0

    @staticmethod
    def _rule_to_dict(row: Any) -> dict[str, Any]:
        return {
            "id": str(row["id"]),
            "wrong_phrase": str(row["wrong_phrase"]),
            "preferred_text": str(row["preferred_text"]),
            "language": str(row["language"]),
            "case_sensitive": bool(row["case_sensitive"]),
            "priority": int(row["priority"]),
            "enabled": bool(row["enabled"]),
            "created_at": str(row["created_at"]),
            "updated_at": str(row["updated_at"]),
        }
