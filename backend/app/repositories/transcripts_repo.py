"""SQLite repository for local transcription history CRUD, search, and pagination."""

from __future__ import annotations

import uuid
from datetime import UTC, datetime
from typing import Any

from app.database.connection import Database


class TranscriptsRepository:
    """Parameterized local transcript storage backed by `transcription_history`."""

    def __init__(self, db: Database) -> None:
        self._db = db

    def create(
        self,
        *,
        original_text: str,
        edited_text: str | None = None,
        detected_language: str | None = None,
        requested_language: str | None = None,
        stt_provider: str | None = "faster_whisper",
        refinement_provider: str | None = None,
        model_id: str | None = None,
        model_revision: str | None = None,
        audio_duration_ms: float | None = None,
        processing_duration_ms: float | None = None,
        session_id: str | None = None,
        privacy_mode: bool = True,
        status: str = "completed",
        error_category: str | None = None,
    ) -> dict[str, Any]:
        transcript_id = f"tr-{uuid.uuid4().hex[:16]}"
        now = datetime.now(UTC).isoformat()
        word_count = len((edited_text or original_text).split())

        with self._db.session() as conn:
            conn.execute(
                """
                INSERT INTO transcription_history (
                    id, session_id, original_text, refined_text, edited_text,
                    detected_language, requested_language, stt_provider,
                    refinement_provider, model_id, model_revision,
                    audio_duration_ms, processing_duration_ms, word_count,
                    status, error_category, privacy_mode, created_at, completed_at
                ) VALUES (?, ?, ?, NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);
                """,
                (
                    transcript_id,
                    session_id,
                    original_text,
                    edited_text,
                    detected_language,
                    requested_language,
                    stt_provider,
                    refinement_provider,
                    model_id,
                    model_revision,
                    audio_duration_ms,
                    processing_duration_ms,
                    word_count,
                    status,
                    error_category,
                    1 if privacy_mode else 0,
                    now,
                    now,
                ),
            )
        return self.get_by_id(transcript_id) or {}

    def get_by_id(self, transcript_id: str) -> dict[str, Any] | None:
        with self._db.session() as conn:
            row = conn.execute(
                "SELECT * FROM transcription_history WHERE id = ?;",
                (transcript_id,),
            ).fetchone()
            return self._row_to_dict(row) if row else None

    def list_transcripts(
        self,
        *,
        search: str | None = None,
        language: str | None = None,
        model_id: str | None = None,
        limit: int = 25,
        offset: int = 0,
    ) -> tuple[list[dict[str, Any]], int]:
        conditions: list[str] = []
        params: list[Any] = []

        if search and search.strip():
            pattern = f"%{search.strip()}%"
            conditions.append("(original_text LIKE ? OR COALESCE(edited_text, '') LIKE ?)")
            params.extend([pattern, pattern])
        if language and language.strip():
            conditions.append("detected_language = ?")
            params.append(language.strip())
        if model_id and model_id.strip():
            conditions.append("model_id = ?")
            params.append(model_id.strip())

        where_clause = f"WHERE {' AND '.join(conditions)}" if conditions else ""
        safe_limit = max(1, min(limit, 100))
        safe_offset = max(0, offset)

        with self._db.session() as conn:
            total_row = conn.execute(
                f"SELECT COUNT(*) AS cnt FROM transcription_history {where_clause};",
                tuple(params),
            ).fetchone()
            total = int(total_row["cnt"]) if total_row else 0

            rows = conn.execute(
                f"""
                SELECT * FROM transcription_history
                {where_clause}
                ORDER BY created_at DESC
                LIMIT ? OFFSET ?;
                """,
                (*params, safe_limit, safe_offset),
            ).fetchall()

        return [self._row_to_dict(r) for r in rows], total

    def update_edited_text(self, transcript_id: str, edited_text: str) -> dict[str, Any] | None:
        word_count = len(edited_text.split())
        with self._db.session() as conn:
            cur = conn.execute(
                """
                UPDATE transcription_history
                SET edited_text = ?, word_count = ?
                WHERE id = ?;
                """,
                (edited_text, word_count, transcript_id),
            )
            if cur.rowcount == 0:
                return None
        return self.get_by_id(transcript_id)

    def delete(self, transcript_id: str) -> bool:
        with self._db.session() as conn:
            cur = conn.execute(
                "DELETE FROM transcription_history WHERE id = ?;",
                (transcript_id,),
            )
            return cur.rowcount > 0

    def clear_all(self) -> int:
        with self._db.session() as conn:
            cur = conn.execute("DELETE FROM transcription_history;")
            return int(cur.rowcount)

    @staticmethod
    def _row_to_dict(row: Any) -> dict[str, Any]:
        return {
            "id": str(row["id"]),
            "session_id": row["session_id"],
            "original_text": str(row["original_text"]),
            "edited_text": row["edited_text"],
            "detected_language": row["detected_language"],
            "requested_language": row["requested_language"],
            "stt_provider": row["stt_provider"],
            "model_id": row["model_id"],
            "model_revision": row["model_revision"],
            "audio_duration_ms": row["audio_duration_ms"],
            "processing_duration_ms": row["processing_duration_ms"],
            "word_count": int(row["word_count"]),
            "status": str(row["status"]),
            "error_category": row["error_category"],
            "privacy_mode": bool(row["privacy_mode"]),
            "created_at": str(row["created_at"]),
            "completed_at": row["completed_at"],
        }
