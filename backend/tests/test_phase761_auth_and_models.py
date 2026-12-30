"""Phase 7.6.1 regression tests for atomic session tokens and bundled model discovery."""

from __future__ import annotations

from pathlib import Path

from fastapi.testclient import TestClient

from app.core.config import Settings
from app.core.paths import get_session_token_path, normalize_local_path
from app.core.security import load_or_create_session_token
from app.main import create_app
from app.stt.models import ModelManager


def _make_fake_model(root: Path, model_id: str, config_bytes: bytes = b"{}") -> Path:
    model_dir = root / model_id
    model_dir.mkdir(parents=True, exist_ok=True)
    (model_dir / "config.json").write_bytes(config_bytes)
    (model_dir / "model.bin").write_bytes(b"fake-weights-nonempty")
    return model_dir


def test_atomic_session_token_creation_and_no_temp_leftover(tmp_path: Path) -> None:
    data_dir = tmp_path / "VaaniFlow Data हिंदी"
    token = load_or_create_session_token(data_dir)
    assert len(token) >= 32
    token_path = get_session_token_path(data_dir)
    assert token_path.read_text(encoding="utf-8") == token
    assert list(data_dir.glob("*.tmp.*")) == []

    rotated = load_or_create_session_token(data_dir)
    assert rotated != token
    assert token_path.read_text(encoding="utf-8") == rotated
    assert list(data_dir.glob("*.tmp.*")) == []


def test_bundled_model_discovery_and_delete_protection(tmp_path: Path) -> None:
    user_models = tmp_path / "user models"
    bundled_models = tmp_path / "bundled resources" / "models"
    _make_fake_model(bundled_models, "small")
    _make_fake_model(bundled_models, "hinglish-swift")

    mgr = ModelManager(user_models, bundled_models_dir=bundled_models)
    assert mgr.is_installed("small") is True
    assert mgr.is_installed("hinglish-swift") is True
    assert mgr.is_installed("tiny") is False
    assert mgr.get_model_path("small") == (bundled_models / "small").resolve()

    # Delete must NOT remove read-only bundled assets.
    assert mgr.delete_model("small") is False
    assert (bundled_models / "small" / "model.bin").is_file()

    # User-managed model takes precedence over bundled copy.
    _make_fake_model(user_models, "small", config_bytes=b'{"source":"user"}')
    assert mgr.get_model_path("small") == (user_models / "small").resolve()
    assert mgr.delete_model("small") is True
    # Bundled fallback remains intact after deleting user override.
    assert mgr.is_installed("small") is True
    assert mgr.get_model_path("small") == (bundled_models / "small").resolve()


def test_api_auth_bundled_models_and_disabled_live_mode(tmp_path: Path) -> None:
    data_dir = tmp_path / "prod data"
    bundled_models = tmp_path / "app resources" / "models"
    _make_fake_model(bundled_models, "small")
    _make_fake_model(bundled_models, "hinglish-swift")

    cfg = Settings(
        env="production",
        data_dir=data_dir,
        bundled_models_dir=bundled_models,
        live_typing_enabled=False,
    )
    app = create_app(cfg)
    with TestClient(app) as client:
        token = get_session_token_path(data_dir).read_text(encoding="utf-8").strip()

        # Health endpoint is public.
        assert client.get("/health").status_code == 200

        # Bad/missing token strictly rejected.
        assert client.get("/api/v1/system/status").status_code == 401
        assert (
            client.get(
                "/api/v1/system/status",
                headers={"X-VaaniFlow-Token": "stale-wrong-token"},
            ).status_code
            == 401
        )

        # Valid token succeeds and exposes bundled offline models.
        headers = {"X-VaaniFlow-Token": token}
        assert client.get("/api/v1/system/status", headers=headers).status_code == 200

        models_resp = client.get("/api/v1/stt/models", headers=headers)
        assert models_resp.status_code == 200
        by_id = {m["id"]: m for m in models_resp.json()["models"]}
        assert by_id["small"]["installed"] is True
        assert by_id["hinglish-swift"]["installed"] is True
        assert by_id["base"]["installed"] is False

        # Live typing remains disabled.
        live_resp = client.post(
            "/api/v1/live/sessions",
            headers=headers,
            json={"model_id": "small", "language": "en", "profile_id": "balanced"},
        )
        assert live_resp.status_code == 404


def test_normalize_local_path_strips_windows_verbatim_prefix(tmp_path: Path) -> None:
    user_models = tmp_path / "user"
    bundled_models = tmp_path / "bundled"
    _make_fake_model(bundled_models, "small")
    _make_fake_model(bundled_models, "hinglish-swift")

    verbatim_bundled = Path(f"\\\\?\\{bundled_models}")
    assert not str(normalize_local_path(verbatim_bundled)).startswith("\\\\?\\")

    mgr = ModelManager(user_models, bundled_models_dir=verbatim_bundled)
    resolved_small = str(mgr.get_model_path("small"))
    resolved_hinglish = str(mgr.get_model_path("hinglish-swift"))
    assert not resolved_small.startswith("\\\\?\\")
    assert not resolved_hinglish.startswith("\\\\?\\")
    assert mgr.is_installed("small") is True
    assert mgr.is_installed("hinglish-swift") is True
