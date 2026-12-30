"""Offline Live Typing session management and overlap reconciliation (Phase 7.4).

Supports pseudo-streaming over bounded overlapping audio segments using the
existing single-worker Faster Whisper CPU INT8 engine. Enforces:
- Monotonic segment ordering & duplicate rejection
- Stale/cancelled session protection
- Bounded in-memory session tracking
- Overlap reconciliation that preserves legitimate repeated words
"""

from __future__ import annotations

import re
import threading
import uuid
from dataclasses import dataclass, field
from datetime import UTC, datetime
from typing import Any, Literal

LiveSessionStatus = Literal[
    "listening",
    "live_transcription",
    "finalizing",
    "completed",
    "cancelled",
    "failed",
]

_WORD_RE = re.compile(r"[^\s]+")
_NORM_RE = re.compile(r"[^\w\u0900-\u097f]+", re.UNICODE)


def _normalize_word(word: str) -> str:
    return _NORM_RE.sub("", word).lower()


def reconcile_overlap(
    committed_text: str,
    next_segment_text: str,
    *,
    max_overlap_words: int = 12,
) -> tuple[str, str]:
    """Append only the non-overlapping suffix of `next_segment_text` to `committed_text`.

    Returns `(delta_to_insert, updated_committed_text)`.

    Preserves legitimate in-sentence repetitions (e.g. "very very good", "no no no")
    by matching strictly the longest suffix of `committed_text` against the prefix
    of `next_segment_text`.
    """
    prev = committed_text.strip()
    nxt = next_segment_text.strip()
    if not nxt:
        return "", prev
    if not prev:
        return nxt, nxt

    prev_words = _WORD_RE.findall(prev)
    next_words = _WORD_RE.findall(nxt)
    prev_norm = [_normalize_word(w) for w in prev_words]
    next_norm = [_normalize_word(w) for w in next_words]

    limit = min(max_overlap_words, len(prev_norm), len(next_norm))
    best_overlap = 0

    for k in range(limit, 0, -1):
        suffix = prev_norm[-k:]
        prefix = next_norm[:k]
        # Skip degenerate all-empty punctuation tokens
        if any(suffix) and suffix == prefix:
            best_overlap = k
            break

    # If the entire next segment is already covered by the committed suffix, emit nothing.
    if best_overlap >= len(next_words):
        return "", prev

    delta_words = next_words[best_overlap:]
    delta = " ".join(delta_words).strip()
    if not delta:
        return "", prev

    return delta, f"{prev} {delta}"


@dataclass
class LiveSession:
    id: str
    model_id: str
    language: str
    profile_id: str
    status: LiveSessionStatus
    created_at: str
    updated_at: str
    last_seq: int = -1
    last_sample_offset: int = 0
    committed_text: str = ""
    pending_text: str = ""
    segments_processed: int = 0
    committed_deltas: list[str] = field(default_factory=list)
    error: str | None = None

    def to_dict(self) -> dict[str, Any]:
        return {
            "id": self.id,
            "model_id": self.model_id,
            "language": self.language,
            "profile_id": self.profile_id,
            "status": self.status,
            "created_at": self.created_at,
            "updated_at": self.updated_at,
            "last_seq": self.last_seq,
            "last_sample_offset": self.last_sample_offset,
            "committed_text": self.committed_text,
            "pending_text": self.pending_text,
            "segments_processed": self.segments_processed,
            "error": self.error,
        }


class LiveSessionError(ValueError):
    """Domain error for invalid live typing session transitions or ordering."""


class LiveSessionManager:
    """Thread-safe bounded registry of offline Live Typing sessions."""

    def __init__(self, *, max_sessions: int = 32) -> None:
        self._max_sessions = max(4, max_sessions)
        self._sessions: dict[str, LiveSession] = {}
        self._lock = threading.Lock()

    def create_session(
        self,
        *,
        model_id: str,
        language: str = "hi-en",
        profile_id: str = "balanced",
    ) -> LiveSession:
        now = datetime.now(UTC).isoformat()
        session = LiveSession(
            id=f"live-{uuid.uuid4().hex[:12]}",
            model_id=model_id,
            language=language,
            profile_id=profile_id,
            status="listening",
            created_at=now,
            updated_at=now,
        )
        with self._lock:
            self._sessions[session.id] = session
            self._evict_oldest_terminal_locked()
        return session

    def get_session(self, session_id: str) -> LiveSession | None:
        with self._lock:
            return self._sessions.get(session_id)

    def commit_segment(
        self,
        session_id: str,
        *,
        seq: int,
        sample_offset: int,
        segment_text: str,
        is_final: bool = False,
    ) -> tuple[str, LiveSession]:
        """Validate ordering & state, reconcile overlap, and commit stable delta."""
        if seq < 0:
            raise LiveSessionError("Segment sequence must be non-negative.")
        if sample_offset < 0:
            raise LiveSessionError("Sample offset must be non-negative.")

        with self._lock:
            session = self._sessions.get(session_id)
            if session is None:
                raise LiveSessionError(f"Unknown live session '{session_id}'.")
            if session.status in ("cancelled", "completed"):
                raise LiveSessionError(
                    f"Live session '{session_id}' is already {session.status}."
                )
            if seq <= session.last_seq:
                raise LiveSessionError(
                    f"Out-of-order or duplicate segment seq={seq} (last_seq={session.last_seq})."
                )
            if sample_offset < session.last_sample_offset:
                raise LiveSessionError(
                    f"Non-monotonic sample_offset={sample_offset} "
                    f"(last={session.last_sample_offset})."
                )

            delta, updated = reconcile_overlap(session.committed_text, segment_text)
            session.last_seq = seq
            session.last_sample_offset = sample_offset
            session.committed_text = updated
            session.pending_text = ""
            session.segments_processed += 1
            if delta:
                session.committed_deltas.append(delta)
            session.status = "completed" if is_final else "live_transcription"
            session.updated_at = datetime.now(UTC).isoformat()
            return delta, session

    def finalize_session(self, session_id: str) -> LiveSession:
        with self._lock:
            session = self._sessions.get(session_id)
            if session is None:
                raise LiveSessionError(f"Unknown live session '{session_id}'.")
            if session.status == "cancelled":
                raise LiveSessionError(f"Live session '{session_id}' was cancelled.")
            session.status = "completed"
            session.pending_text = ""
            session.updated_at = datetime.now(UTC).isoformat()
            return session

    def cancel_session(self, session_id: str) -> LiveSession:
        with self._lock:
            session = self._sessions.get(session_id)
            if session is None:
                raise LiveSessionError(f"Unknown live session '{session_id}'.")
            session.status = "cancelled"
            session.pending_text = ""
            session.updated_at = datetime.now(UTC).isoformat()
            return session

    def _evict_oldest_terminal_locked(self) -> None:
        if len(self._sessions) <= self._max_sessions:
            return
        terminal = [
            (sid, s.updated_at)
            for sid, s in self._sessions.items()
            if s.status in ("completed", "cancelled", "failed")
        ]
        terminal.sort(key=lambda item: item[1])
        excess = len(self._sessions) - self._max_sessions
        for sid, _ in terminal[:excess]:
            self._sessions.pop(sid, None)
