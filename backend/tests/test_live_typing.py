"""Phase 7.4 tests for offline Live Typing session management & overlap reconciliation."""

from __future__ import annotations

from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.core.config import Settings
from app.main import create_app
from app.stt.live_session import LiveSessionError, LiveSessionManager, reconcile_overlap


def test_reconcile_overlap_english_and_hinglish() -> None:
    delta, full = reconcile_overlap(
        "Hello everyone mera naam",
        "mera naam Raunak Sharma hai",
    )
    assert delta == "Raunak Sharma hai"
    assert full == "Hello everyone mera naam Raunak Sharma hai"

    # Full suffix duplicate produces empty delta
    delta2, full2 = reconcile_overlap(full, "Raunak Sharma hai")
    assert delta2 == ""
    assert full2 == full


def test_reconcile_overlap_preserves_legitimate_repetitions() -> None:
    # Intra-segment repetitions must remain intact
    delta, full = reconcile_overlap("", "that was very very good")
    assert delta == "that was very very good"
    assert full == "that was very very good"

    delta2, full2 = reconcile_overlap("I said", "no no no please stop")
    assert delta2 == "no no no please stop"
    assert full2 == "I said no no no please stop"


def test_reconcile_overlap_handles_silence_and_empty() -> None:
    assert reconcile_overlap("Hello world", "") == ("", "Hello world")
    assert reconcile_overlap("Hello world", "   ") == ("", "Hello world")
    assert reconcile_overlap("", "First words") == ("First words", "First words")


def test_live_session_ordering_duplicate_cancel_and_eviction() -> None:
    mgr = LiveSessionManager(max_sessions=4)
    s = mgr.create_session(model_id="small", language="en")

    d0, s = mgr.commit_segment(s.id, seq=0, sample_offset=0, segment_text="Hello world")
    assert d0 == "Hello world"

    # Duplicate seq rejected
    with pytest.raises(LiveSessionError):
        mgr.commit_segment(s.id, seq=0, sample_offset=16000, segment_text="dup")

    # Non-monotonic sample offset rejected (after advancing offset to 24000)
    d1, s = mgr.commit_segment(
        s.id, seq=1, sample_offset=24000, segment_text="world how are you"
    )
    assert d1 == "how are you"
    assert s.committed_text == "Hello world how are you"

    with pytest.raises(LiveSessionError):
        mgr.commit_segment(s.id, seq=2, sample_offset=8000, segment_text="stale")

    # Cancel blocks subsequent commits
    mgr.cancel_session(s.id)
    with pytest.raises(LiveSessionError):
        mgr.commit_segment(s.id, seq=3, sample_offset=48000, segment_text="late text")

    # Eviction caps terminal sessions
    for _ in range(6):
        tmp = mgr.create_session(model_id="small", language="en")
        mgr.finalize_session(tmp.id)
    assert len(mgr._sessions) <= 4


def test_live_session_api_disabled_by_default(tmp_path: Path) -> None:
    token = "live-disabled-check"
    cfg = Settings(env="test", host="127.0.0.1", port=8765, data_dir=tmp_path, session_token=token)
    client = TestClient(create_app(cfg))
    headers = {"X-VaaniFlow-Token": token}
    with client:
        assert client.post("/api/v1/live/sessions", headers=headers, json={}).status_code == 404


def test_live_session_api_requires_auth_and_lifecycle(tmp_path: Path) -> None:
    token = "live-test-token-74"
    cfg = Settings(
        env="test",
        host="127.0.0.1",
        port=8765,
        data_dir=tmp_path,
        session_token=token,
        live_typing_enabled=True,
    )
    client = TestClient(create_app(cfg))
    headers = {"X-VaaniFlow-Token": token}

    with client:
        # Auth enforced
        assert client.post("/api/v1/live/sessions", json={}).status_code == 401

        created = client.post(
            "/api/v1/live/sessions",
            headers=headers,
            json={"model_id": "small", "language": "en", "profile_id": "balanced"},
        )
        assert created.status_code == 201
        sid = created.json()["id"]

        fetched = client.get(f"/api/v1/live/sessions/{sid}", headers=headers)
        assert fetched.status_code == 200
        assert fetched.json()["status"] == "listening"

        cancelled = client.post(f"/api/v1/live/sessions/{sid}/cancel", headers=headers)
        assert cancelled.status_code == 200
        assert cancelled.json()["status"] == "cancelled"

        # Finalize after cancel must return 409 conflict
        res = client.post(f"/api/v1/live/sessions/{sid}/finalize", headers=headers)
        assert res.status_code == 409
