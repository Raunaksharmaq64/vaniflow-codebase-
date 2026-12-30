"""Phase 2 automated tests: audio preprocessing, models, offline STT jobs, and transcripts."""

from __future__ import annotations

import io
import math
import struct
import time
import wave
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.audio.processing import (
    AudioValidationError,
    decode_and_preprocess_audio,
    normalize_transcript_text,
)
from app.audio.transliterate import devanagari_to_hinglish, has_devanagari
from app.core.config import Settings
from app.main import create_app
from app.stt.models import ModelManager


def _make_wav_bytes(
    *,
    sample_rate: int = 16_000,
    channels: int = 1,
    duration_seconds: float = 0.6,
    amplitude: int = 0,
    freq_hz: float = 440.0,
) -> bytes:
    frames = int(sample_rate * duration_seconds)
    buf = io.BytesIO()
    with wave.open(buf, "wb") as wf:
        wf.setnchannels(channels)
        wf.setsampwidth(2)
        wf.setframerate(sample_rate)
        data = bytearray()
        for i in range(frames):
            val = (
                int(amplitude * math.sin(2.0 * math.pi * freq_hz * i / sample_rate))
                if amplitude
                else 0
            )
            for _ in range(channels):
                data.extend(struct.pack("<h", val))
        wf.writeframes(bytes(data))
    return buf.getvalue()


def _make_client(
    tmp_path: Path, token: str = "phase2-token-123"
) -> tuple[TestClient, dict[str, str]]:
    cfg = Settings(
        env="test",
        host="127.0.0.1",
        port=8765,
        data_dir=tmp_path,
        session_token=token,
    )
    app = create_app(cfg)
    return TestClient(app), {"X-VaaniFlow-Token": token}


def test_audio_preprocessing_wav_stereo_resample_and_silence() -> None:
    # Silent mono 16 kHz WAV
    silent_wav = _make_wav_bytes(amplitude=0, duration_seconds=0.5)
    proc_silent = decode_and_preprocess_audio(silent_wav, content_type="audio/wav")
    assert proc_silent.sample_rate == 16_000
    assert proc_silent.is_silent is True
    assert proc_silent.source_format == "wav"

    # Loud stereo 48 kHz WAV -> downmixed mono & resampled to 16 kHz
    loud_wav = _make_wav_bytes(
        sample_rate=48_000, channels=2, duration_seconds=0.5, amplitude=16000
    )
    proc_loud = decode_and_preprocess_audio(loud_wav, content_type="audio/wav")
    assert proc_loud.sample_rate == 16_000
    assert proc_loud.original_sample_rate == 48_000
    assert proc_loud.original_channels == 2
    assert proc_loud.is_silent is False
    assert proc_loud.peak > 0.4


def test_audio_validation_rejects_malformed_empty_and_too_short() -> None:
    with pytest.raises(AudioValidationError):
        decode_and_preprocess_audio(b"", content_type="audio/wav")

    with pytest.raises(AudioValidationError):
        decode_and_preprocess_audio(b"not-a-wav", content_type="audio/wav")

    short_wav = _make_wav_bytes(duration_seconds=0.05)
    with pytest.raises(AudioValidationError):
        decode_and_preprocess_audio(short_wav, content_type="audio/wav")

    odd_pcm = b"\x00\x01\x02"
    with pytest.raises(AudioValidationError):
        decode_and_preprocess_audio(odd_pcm, content_type="audio/pcm")


def test_transcript_normalization_preserves_hindi_and_strips_controls() -> None:
    raw = "  Hello   नमस्ते\x00\r\n  world   from   VaaniFlow  \n\n"
    assert normalize_transcript_text(raw) == "Hello नमस्ते\nworld from VaaniFlow"


def test_model_manager_catalogue_and_path_traversal_guard(tmp_path: Path) -> None:
    mm = ModelManager(tmp_path / "models")
    items = mm.list_catalogue()
    ids = {m["id"] for m in items}
    assert ids == {"tiny", "base", "small", "hinglish-swift"}
    assert all(m["multilingual"] is True for m in items)
    assert all(m["installed"] is False for m in items)

    with pytest.raises(ValueError):
        mm.get_model_path("../escape")

    with pytest.raises(ValueError):
        mm.get_spec("large-v3")


def test_audio_capabilities_and_models_endpoints(tmp_path: Path) -> None:
    client, headers = _make_client(tmp_path)
    with client:
        caps = client.get("/api/v1/audio/capabilities", headers=headers)
        assert caps.status_code == 200
        body = caps.json()
        assert body["offline_only"] is True
        assert body["runtime_available"] is True
        assert body["engine"]["compute_type"] == "int8"

        models = client.get("/api/v1/stt/models", headers=headers)
        assert models.status_code == 200
        assert len(models.json()["models"]) == 4

        bad_del = client.delete("/api/v1/stt/models/not-a-real-model", headers=headers)
        assert bad_del.status_code == 422

        bad_load = client.post(
            "/api/v1/stt/models/load",
            headers=headers,
            json={"model_id": "base"},
        )
        assert bad_load.status_code == 409


def test_silence_transcription_completes_without_downloading_model(tmp_path: Path) -> None:
    client, headers = _make_client(tmp_path)
    silent_wav = _make_wav_bytes(amplitude=0, duration_seconds=0.6)
    with client:
        submit = client.post(
            "/api/v1/stt/transcribe?model_id=base&language=hi-en",
            headers={**headers, "Content-Type": "audio/wav"},
            content=silent_wav,
        )
        assert submit.status_code == 202
        job_id = submit.json()["id"]

        final = None
        for _ in range(30):
            poll = client.get(f"/api/v1/stt/jobs/{job_id}", headers=headers)
            assert poll.status_code == 200
            data = poll.json()
            if data["status"] in ("completed", "failed", "cancelled"):
                final = data
                break
            time.sleep(0.1)

        assert final is not None
        assert final["status"] == "completed"
        assert final["result"]["is_silent"] is True
        assert final["result"]["text"] == ""


def test_non_silent_transcription_fails_fast_when_model_missing(tmp_path: Path) -> None:
    client, headers = _make_client(tmp_path)
    loud_wav = _make_wav_bytes(amplitude=12000, duration_seconds=0.6)
    with client:
        resp = client.post(
            "/api/v1/stt/transcribe?model_id=base&language=en",
            headers={**headers, "Content-Type": "audio/wav"},
            content=loud_wav,
        )
        assert resp.status_code == 409
        assert "not installed locally" in resp.json()["error"]["message"]


def test_transcripts_crud_search_filter_edit_and_clear(tmp_path: Path) -> None:
    client, headers = _make_client(tmp_path)
    with client:
        r1 = client.post(
            "/api/v1/transcripts",
            headers=headers,
            json={
                "original_text": "Namaste team let's ship VaaniFlow",
                "detected_language": "hi-en",
                "model_id": "base",
            },
        )
        assert r1.status_code == 201
        id1 = r1.json()["id"]

        r2 = client.post(
            "/api/v1/transcripts",
            headers=headers,
            json={
                "original_text": "Testing English speech output",
                "detected_language": "en",
                "model_id": "tiny",
            },
        )
        assert r2.status_code == 201

        listed = client.get("/api/v1/transcripts", headers=headers)
        assert listed.status_code == 200
        assert listed.json()["total"] == 2

        searched = client.get("/api/v1/transcripts?search=VaaniFlow", headers=headers)
        assert searched.json()["total"] == 1
        assert searched.json()["items"][0]["id"] == id1

        filtered = client.get("/api/v1/transcripts?language=en", headers=headers)
        assert filtered.json()["total"] == 1

        edited = client.patch(
            f"/api/v1/transcripts/{id1}",
            headers=headers,
            json={"edited_text": "Namaste team, shipping VaaniFlow v0.2!"},
        )
        assert edited.status_code == 200
        assert edited.json()["edited_text"] == "Namaste team, shipping VaaniFlow v0.2!"
        assert edited.json()["original_text"] == "Namaste team let's ship VaaniFlow"

        deleted = client.delete(f"/api/v1/transcripts/{id1}", headers=headers)
        assert deleted.status_code == 200

        cleared = client.delete("/api/v1/transcripts", headers=headers)
        assert cleared.status_code == 200
        assert cleared.json()["removed_count"] == 1


def test_devanagari_to_hinglish_preserves_english_and_avoids_urdu() -> None:
    hindi = "मेरा नाम रौनक शर्मा है। मैं एक full stack application बना रहा हूँ।"
    assert has_devanagari(hindi) is True
    out = devanagari_to_hinglish(hindi)
    assert "mera" in out.lower()
    assert "naam" in out.lower()
    assert "hai" in out.lower()
    assert "full stack application" in out
    assert not has_devanagari(out)
    # Ensure zero Urdu/Perso-Arabic characters
    assert not any("\u0600" <= ch <= "\u06ff" for ch in out)
