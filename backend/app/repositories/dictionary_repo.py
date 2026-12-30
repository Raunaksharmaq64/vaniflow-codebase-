"""SQLite repository for the user's personal dictionary (Phase 4)."""

from __future__ import annotations

import sqlite3
import uuid
from datetime import UTC, datetime
from typing import Any

from app.database.connection import Database


class DuplicateEntryError(ValueError):
    """Raised when inserting a dictionary entry that already exists for that language."""


class DictionaryRepository:
    """Parameterized CRUD, search, toggle, and JSON import/export for `personal_dictionary`."""

    def __init__(self, db: Database) -> None:
        self._db = db

    def list_entries(
        self,
        *,
        search: str | None = None,
        language: str | None = None,
        category: str | None = None,
        enabled_only: bool = False,
    ) -> list[dict[str, Any]]:
        conditions: list[str] = []
        params: list[Any] = []

        if search and search.strip():
            pattern = f"%{search.strip()}%"
            conditions.append(
                "(original_word LIKE ? OR preferred_spelling LIKE ? OR COALESCE(notes, '') LIKE ?)"
            )
            params.extend([pattern, pattern, pattern])
        if language and language.strip():
            conditions.append("language = ?")
            params.append(language.strip())
        if category and category.strip():
            conditions.append("category = ?")
            params.append(category.strip())
        if enabled_only:
            conditions.append("enabled = 1")

        where_clause = f"WHERE {' AND '.join(conditions)}" if conditions else ""
        with self._db.session() as conn:
            rows = conn.execute(
                f"""
                SELECT * FROM personal_dictionary
                {where_clause}
                ORDER BY preferred_spelling COLLATE NOCASE ASC;
                """,
                tuple(params),
            ).fetchall()
        return [self._row_to_dict(r) for r in rows]

    def get_by_id(self, entry_id: str) -> dict[str, Any] | None:
        with self._db.session() as conn:
            row = conn.execute(
                "SELECT * FROM personal_dictionary WHERE id = ?;",
                (entry_id,),
            ).fetchone()
            return self._row_to_dict(row) if row else None

    def create(
        self,
        *,
        original_word: str,
        preferred_spelling: str,
        language: str = "hi-en",
        category: str = "general",
        enabled: bool = True,
        notes: str | None = None,
    ) -> dict[str, Any]:
        orig = original_word.strip()
        pref = preferred_spelling.strip()
        lang = language.strip() or "hi-en"
        cat = category.strip() or "general"
        if not orig or not pref:
            raise ValueError("Both original_word and preferred_spelling are required.")

        entry_id = f"dict-{uuid.uuid4().hex[:16]}"
        now = datetime.now(UTC).isoformat()
        try:
            with self._db.session() as conn:
                conn.execute(
                    """
                    INSERT INTO personal_dictionary (
                        id, original_word, preferred_spelling, language,
                        category, enabled, notes, created_at, updated_at
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?);
                    """,
                    (
                        entry_id,
                        orig,
                        pref,
                        lang,
                        cat,
                        1 if enabled else 0,
                        notes.strip() if notes else None,
                        now,
                        now,
                    ),
                )
        except sqlite3.IntegrityError as exc:
            raise DuplicateEntryError(
                f"Entry '{orig}' already exists for language '{lang}'."
            ) from exc
        return self.get_by_id(entry_id) or {}

    def update(
        self,
        entry_id: str,
        *,
        original_word: str | None = None,
        preferred_spelling: str | None = None,
        language: str | None = None,
        category: str | None = None,
        enabled: bool | None = None,
        notes: str | None = None,
    ) -> dict[str, Any] | None:
        current = self.get_by_id(entry_id)
        if not current:
            return None

        new_orig = original_word.strip() if original_word is not None else current["original_word"]
        new_pref = (
            preferred_spelling.strip()
            if preferred_spelling is not None
            else current["preferred_spelling"]
        )
        new_lang = language.strip() if language is not None else current["language"]
        new_cat = category.strip() if category is not None else current["category"]
        new_enabled = enabled if enabled is not None else current["enabled"]
        new_notes = notes.strip() if notes is not None else current["notes"]

        if not new_orig or not new_pref:
            raise ValueError("Both original_word and preferred_spelling must be non-empty.")

        now = datetime.now(UTC).isoformat()
        try:
            with self._db.session() as conn:
                conn.execute(
                    """
                    UPDATE personal_dictionary
                    SET original_word = ?, preferred_spelling = ?, language = ?,
                        category = ?, enabled = ?, notes = ?, updated_at = ?
                    WHERE id = ?;
                    """,
                    (
                        new_orig,
                        new_pref,
                        new_lang,
                        new_cat,
                        1 if new_enabled else 0,
                        new_notes,
                        now,
                        entry_id,
                    ),
                )
        except sqlite3.IntegrityError as exc:
            raise DuplicateEntryError(
                f"Entry '{new_orig}' already exists for language '{new_lang}'."
            ) from exc
        return self.get_by_id(entry_id)

    def delete(self, entry_id: str) -> bool:
        with self._db.session() as conn:
            cur = conn.execute("DELETE FROM personal_dictionary WHERE id = ?;", (entry_id,))
            return cur.rowcount > 0

    def export_entries(self) -> list[dict[str, Any]]:
        return [
            {
                "original_word": item["original_word"],
                "preferred_spelling": item["preferred_spelling"],
                "language": item["language"],
                "category": item["category"],
                "enabled": item["enabled"],
                "notes": item["notes"],
            }
            for item in self.list_entries()
        ]

    def import_entries(self, items: list[dict[str, Any]]) -> dict[str, int]:
        added = 0
        skipped = 0
        for item in items:
            orig = str(item.get("original_word", "")).strip()
            pref = str(item.get("preferred_spelling", "")).strip()
            if not orig or not pref:
                skipped += 1
                continue
            try:
                self.create(
                    original_word=orig,
                    preferred_spelling=pref,
                    language=str(item.get("language", "hi-en")).strip() or "hi-en",
                    category=str(item.get("category", "general")).strip() or "general",
                    enabled=bool(item.get("enabled", True)),
                    notes=item.get("notes"),
                )
                added += 1
            except DuplicateEntryError:
                skipped += 1
        return {"added": added, "skipped": skipped}

    @staticmethod
    def _row_to_dict(row: Any) -> dict[str, Any]:
        return {
            "id": str(row["id"]),
            "original_word": str(row["original_word"]),
            "preferred_spelling": str(row["preferred_spelling"]),
            "language": str(row["language"]),
            "category": str(row["category"]) if row["category"] else "general",
            "enabled": bool(row["enabled"]),
            "notes": row["notes"],
            "created_at": str(row["created_at"]),
            "updated_at": str(row["updated_at"]),
        }
