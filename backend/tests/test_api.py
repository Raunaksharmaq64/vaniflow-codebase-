"""Automated backend tests for VaaniFlow Phase 1."""

from __future__ import annotations

import sqlite3
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError

from app.core.config import Settings
from app.core.logging import redact_secrets
from app.database.connection import Database
from app.database.migrations import run_migrations
from app.main import create_app
from app.providers.base import FailoverPolicy, ProviderDescriptor


def _make_client(
    tmp_path: Path,
    token: str = "test-session-token-123456",
) -> tuple[TestClient, Settings]:
    cfg = Settings(
        env="test",
        host="127.0.0.1",
        port=8765,
        data_dir=tmp_path,
        session_token=token,
    )
    app = create_app(cfg)
    return TestClient(app), cfg


def test_health_endpoint_is_public(tmp_path: Path) -> None:
    client, _ = _make_client(tmp_path)
    with client:
        resp = client.get("/health")
    assert resp.status_code == 200
    body = resp.json()
    assert body["status"] == "ok"
    assert body["service"] == "vaaniflow-backend"
    assert body["phase"] == "phase-1"


def test_protected_endpoints_require_session_token(tmp_path: Path) -> None:
    client, _ = _make_client(tmp_path)
    with client:
        for path in ("/api/v1/system/status", "/api/v1/settings", "/api/v1/providers/status"):
            missing = client.get(path)
            assert missing.status_code == 401
            assert missing.json()["error"]["code"] == "unauthorized"

            wrong = client.get(path, headers={"X-VaaniFlow-Token": "wrong-token"})
            assert wrong.status_code == 401


def test_session_token_auto_generation_and_persistence(tmp_path: Path) -> None:
    cfg = Settings(
        env="test",
        host="127.0.0.1",
        port=8765,
        data_dir=tmp_path,
        session_token=None,
    )
    app = create_app(cfg)
    with TestClient(app) as client:
        token_file = tmp_path / "session.token"
        assert token_file.exists()
        token = token_file.read_text(encoding="utf-8").strip()
        assert len(token) >= 32
        ok = client.get("/api/v1/settings", headers={"X-VaaniFlow-Token": token})
        assert ok.status_code == 200


def test_system_status_reports_real_database_and_phase1_flags(tmp_path: Path) -> None:
    token = "valid-token-abc"
    client, _ = _make_client(tmp_path, token=token)
    with client:
        resp = client.get("/api/v1/system/status", headers={"X-VaaniFlow-Token": token})
    assert resp.status_code == 200
    body = resp.json()
    assert body["database"]["connected"] is True
    assert "0001_initial_schema" in body["database"]["applied_migrations"]
    assert body["providers_total"] == 5
    assert body["providers_ready"] == 0
    assert body["recording_available"] is True
    assert body["transcription_available"] is False
    assert body["text_injection_available"] is False


def test_settings_defaults_update_and_restart_persistence(tmp_path: Path) -> None:
    token = "persist-token-xyz"
    headers = {"X-VaaniFlow-Token": token}

    # First lifecycle: read defaults and patch settings
    client1, _ = _make_client(tmp_path, token=token)
    with client1:
        initial = client1.get("/api/v1/settings", headers=headers)
        assert initial.status_code == 200
        assert initial.json()["theme"] == "dark"
        assert initial.json()["privacy_mode"] is True

        # Empty patch returns current settings safely without error
        noop = client1.patch("/api/v1/settings", headers=headers, json={})
        assert noop.status_code == 200
        assert noop.json()["theme"] == "dark"

        patched = client1.patch(
            "/api/v1/settings",
            headers=headers,
            json={
                "theme": "light",
                "language": "hi",
                "shortcut_hotkey": "  Ctrl+Alt+Space  ",
            },
        )
        assert patched.status_code == 200
        assert patched.json()["theme"] == "light"
        assert patched.json()["language"] == "hi"
        assert patched.json()["shortcut_hotkey"] == "Ctrl+Alt+Space"
        assert patched.json()["updated_at"] is not None

    # Second lifecycle (simulating backend restart)
    client2, _ = _make_client(tmp_path, token=token)
    with client2:
        reloaded = client2.get("/api/v1/settings", headers=headers)
        assert reloaded.status_code == 200
        body = reloaded.json()
        assert body["theme"] == "light"
        assert body["language"] == "hi"
        assert body["shortcut_hotkey"] == "Ctrl+Alt+Space"


def test_privacy_mode_blocks_cloud_mode_and_invalid_payloads(tmp_path: Path) -> None:
    token = "privacy-token-123"
    headers = {"X-VaaniFlow-Token": token}
    client, _ = _make_client(tmp_path, token=token)
    with client:
        # Privacy mode defaults to True -> cloud mode rejected
        blocked = client.patch(
            "/api/v1/settings",
            headers=headers,
            json={"transcription_mode": "cloud"},
        )
        assert blocked.status_code == 422
        assert blocked.json()["error"]["code"] == "validation_error"

        # Disabling privacy mode allows cloud mode preference; re-enabling while cloud fails
        disable_privacy = client.patch(
            "/api/v1/settings",
            headers=headers,
            json={"privacy_mode": False, "transcription_mode": "cloud"},
        )
        assert disable_privacy.status_code == 200
        reenable = client.patch(
            "/api/v1/settings",
            headers=headers,
            json={"privacy_mode": True},
        )
        assert reenable.status_code == 422

        # Unknown field rejected
        extra = client.patch(
            "/api/v1/settings",
            headers=headers,
            json={"unknown_setting": True},
        )
        assert extra.status_code == 422
        assert extra.json()["error"]["code"] == "validation_error"

        # Whitespace-only hotkey rejected with JSON-serializable 422 (never 500)
        blank_hotkey = client.patch(
            "/api/v1/settings",
            headers=headers,
            json={"shortcut_hotkey": "   "},
        )
        assert blank_hotkey.status_code == 422
        assert blank_hotkey.json()["error"]["code"] == "validation_error"

        # Invalid enum value rejected
        bad_lang = client.patch(
            "/api/v1/settings",
            headers=headers,
            json={"language": "fr"},
        )
        assert bad_lang.status_code == 422


def test_cors_allows_local_origins_and_blocks_external_origins(tmp_path: Path) -> None:
    client, _ = _make_client(tmp_path)
    with client:
        allowed = client.options(
            "/health",
            headers={
                "Origin": "http://127.0.0.1:1420",
                "Access-Control-Request-Method": "GET",
            },
        )
        assert allowed.headers.get("access-control-allow-origin") == "http://127.0.0.1:1420"

        blocked = client.options(
            "/health",
            headers={
                "Origin": "https://evil.example.com",
                "Access-Control-Request-Method": "GET",
            },
        )
        assert blocked.headers.get("access-control-allow-origin") is None


def test_not_found_uses_consistent_error_envelope(tmp_path: Path) -> None:
    client, _ = _make_client(tmp_path)
    with client:
        resp = client.get("/api/v1/does-not-exist")
    assert resp.status_code == 404
    body = resp.json()
    assert body["error"]["code"] == "not_found"


def test_providers_status_honestly_reports_not_implemented(tmp_path: Path) -> None:
    token = "prov-token-123"
    client, _ = _make_client(tmp_path, token=token)
    with client:
        resp = client.get("/api/v1/providers/status", headers={"X-VaaniFlow-Token": token})
    assert resp.status_code == 200
    body = resp.json()
    assert body["external_calls_enabled"] is False
    ids = {item["id"] for item in body["providers"]}
    assert ids == {"faster_whisper", "groq_whisper", "sarvam_ai", "gemini", "groq_llm"}
    for item in body["providers"]:
        assert item["configured"] is False
        if item["id"] == "faster_whisper":
            assert item["status"] == "unavailable"
        else:
            assert item["status"] == "not_implemented"


def test_migrations_are_idempotent_and_create_prepared_tables(tmp_path: Path) -> None:
    db = Database(tmp_path / "test.db")
    first = run_migrations(db)
    second = run_migrations(db)
    assert first == [
        "0001_initial_schema",
        "0002_phase2_transcripts",
        "0003_phase4_personalization",
    ]
    assert second == []

    with db.session() as conn:
        tables = {
            row["name"]
            for row in conn.execute("SELECT name FROM sqlite_master WHERE type='table';").fetchall()
        }
    assert {
        "schema_migrations",
        "app_settings",
        "transcription_history",
        "personal_dictionary",
        "usage_events",
    }.issubset(tables)


def test_migrations_missing_dir_and_config_validation(tmp_path: Path) -> None:
    db = Database(tmp_path / "test.db")
    with pytest.raises(FileNotFoundError):
        run_migrations(db, migrations_dir=tmp_path / "nonexistent")

    with pytest.raises(ValidationError):
        Settings(port=0)

    with pytest.raises(ValidationError):
        Settings(port=70000)


def test_database_atomic_migration_rollback_on_bad_sql(tmp_path: Path) -> None:
    bad_dir = tmp_path / "migrations"
    bad_dir.mkdir()
    (bad_dir / "0001_bad.sql").write_text(
        "CREATE TABLE temp_a (id TEXT PRIMARY KEY);\nINVALID SQL STATEMENT;\n",
        encoding="utf-8",
    )
    db = Database(tmp_path / "rollback.db")
    with pytest.raises(sqlite3.OperationalError):
        run_migrations(db, migrations_dir=bad_dir)

    with db.session() as conn:
        tables = {
            row["name"]
            for row in conn.execute("SELECT name FROM sqlite_master WHERE type='table';").fetchall()
        }
    assert "temp_a" not in tables
    assert db.get_applied_migrations() == []


def test_secret_redaction_and_failover_policy() -> None:
    raw = (
        "api_key=gsk_supersecretvalue123456 "
        "token: mytoken999 "
        "Authorization: Bearer abc.def.ghi "
        "X-VaaniFlow-Token: local-secret-xyz "
        "key=AIzaSyDummyExampleKey12345 "
        "other=sk-1234567890abcdef"
    )
    redacted = redact_secrets(raw)
    for leaked in (
        "gsk_supersecretvalue123456",
        "mytoken999",
        "abc.def.ghi",
        "local-secret-xyz",
        "AIzaSyDummyExampleKey12345",
        "sk-1234567890abcdef",
    ):
        assert leaked not in redacted
    assert "[REDACTED]" in redacted

    local_desc = ProviderDescriptor(
        id="faster_whisper",
        display_name="Local",
        category="stt",
        is_local=True,
        supported_languages=("en",),
        capabilities=(),
    )
    cloud_desc = ProviderDescriptor(
        id="groq_whisper",
        display_name="Cloud",
        category="stt",
        is_local=False,
        supported_languages=("en",),
        capabilities=(),
    )
    strict = FailoverPolicy(privacy_mode=True, allow_cloud_failover=True)
    assert strict.permits_provider(local_desc) is True
    assert strict.permits_provider(cloud_desc) is False
