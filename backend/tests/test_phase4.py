"""Automated backend tests for VaaniFlow Phase 4 features."""

from __future__ import annotations

import math
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.audio.enhancement import enhance_audio
from app.audio.processing import ProcessedAudio
from app.audio.transliterate import devanagari_to_hinglish
from app.core.config import Settings
from app.main import create_app
from app.refinement.pipeline import CorrectionRuleData, RefinementPipeline
from app.stt.engine import detect_repetition_loop
from app.stt.profiles import INFERENCE_PROFILES, get_inference_profile

TOKEN = "phase4-test-token-987654"
HEADERS = {"X-VaaniFlow-Token": TOKEN}


def _make_client(tmp_path: Path) -> TestClient:
    cfg = Settings(
        env="test",
        host="127.0.0.1",
        port=8765,
        data_dir=tmp_path,
        session_token=TOKEN,
    )
    return TestClient(create_app(cfg))


def _make_audio(
    amplitude: float = 0.1,
    dc_offset: float = 0.0,
    clipping: bool = False,
) -> ProcessedAudio:
    samples = [
        max(-1.0, min(1.0, dc_offset + amplitude * math.sin(2 * math.pi * 440 * i / 16000)))
        for i in range(1600)
    ]
    rms = math.sqrt(sum(s * s for s in samples) / len(samples))
    peak = max(abs(s) for s in samples)
    return ProcessedAudio(
        samples=samples,
        sample_rate=16000,
        duration_seconds=0.1,
        original_sample_rate=16000,
        original_channels=1,
        rms=round(rms, 6),
        peak=round(peak, 6),
        is_silent=rms < 0.004,
        is_clipping=clipping,
        source_format="wav",
    )


def test_audio_enhancement_removes_dc_and_boosts_quiet_speech() -> None:
    quiet = _make_audio(amplitude=0.1, dc_offset=0.05)
    enhanced, report = enhance_audio(quiet)
    assert report.applied is True
    assert abs(report.dc_offset_removed - 0.05) < 0.002
    assert report.gain_applied > 1.5
    assert enhanced.peak <= 0.75

    # Clipping audio must never be boosted further
    clipped = _make_audio(amplitude=0.95, clipping=True)
    _, clip_report = enhance_audio(clipped)
    assert clip_report.gain_applied == 1.0


def test_inference_profiles_are_valid_and_reject_unknown() -> None:
    assert set(INFERENCE_PROFILES.keys()) == {"fast", "balanced", "accuracy"}
    assert get_inference_profile("fast").beam_size == 1
    assert get_inference_profile("balanced").beam_size == 3
    assert get_inference_profile("accuracy").beam_size == 5
    assert get_inference_profile(None).id == "balanced"
    with pytest.raises(ValueError):
        get_inference_profile("ultra")


def test_hinglish_transliteration_maps_tech_terms_and_names() -> None:
    out = devanagari_to_hinglish("मुझे फास्ट एपीआई और पोस्टग्रेस इस्तेमाल करके एक वेबसाइट बनानी है।")
    assert "mujhe" in out.lower()
    assert "FastAPI" in out
    assert "PostgreSQL" in out
    assert "website" in out
    assert "banani" in out
    assert "hai." in out

    name_out = devanagari_to_hinglish("मेरा नाम रौनक शर्मा है।")
    assert "Raunak" in name_out
    assert "Sharma" in name_out


def test_refinement_pipeline_modes_and_boundary_safety() -> None:
    pipe = RefinementPipeline()
    rules = [
        CorrectionRuleData(wrong_phrase="fast api", preferred_text="FastAPI", priority=10),
        CorrectionRuleData(wrong_phrase="go", preferred_text="GoLang", priority=20),
    ]

    # Raw preserves spoken words
    raw = pipe.run(
        raw_text="um hello hello fast api good going",
        normalized_text="um hello hello fast api good going",
        mode="raw",
        correction_rules=rules,
    )
    assert "um" in raw.final_text
    assert "FastAPI" in raw.final_text
    # Boundary safety: "go" must NOT corrupt "good" or "going"
    assert "good" in raw.final_text
    assert "going" in raw.final_text

    # Smart removes fillers & duplicate words and capitalizes sentence start
    smart = pipe.run(
        raw_text="um hello hello world",
        normalized_text="um hello hello world",
        mode="smart",
    )
    assert smart.final_text == "Hello world"

    # Professional adds trailing period and removes fillers
    prof = pipe.run(
        raw_text="uh please send the update for fast api",
        normalized_text="uh please send the update for fast api",
        mode="professional",
        correction_rules=rules,
    )
    assert prof.final_text == "Please send the update for FastAPI."

    # Developer mode preserves identifiers and casing
    dev = pipe.run(
        raw_text="use getUserById() with user_id = 42",
        normalized_text="use getUserById() with user_id = 42",
        mode="developer",
    )
    assert "getUserById()" in dev.final_text
    assert "user_id = 42" in dev.final_text
    assert dev.final_text.startswith("use ")


def test_dictionary_crud_duplicate_guard_and_import_export(tmp_path: Path) -> None:
    with _make_client(tmp_path) as client:
        created = client.post(
            "/api/v1/dictionary",
            headers=HEADERS,
            json={
                "original_word": "vaani flow",
                "preferred_spelling": "VaaniFlow",
                "language": "hi-en",
                "category": "brand",
            },
        )
        assert created.status_code == 201
        entry_id = created.json()["id"]

        # Duplicate rejected with 409
        dup = client.post(
            "/api/v1/dictionary",
            headers=HEADERS,
            json={
                "original_word": "vaani flow",
                "preferred_spelling": "VaaniFlow",
                "language": "hi-en",
            },
        )
        assert dup.status_code == 409

        # Search + update toggle
        found = client.get("/api/v1/dictionary?search=vaani", headers=HEADERS)
        assert found.status_code == 200
        assert found.json()["total"] == 1

        toggled = client.patch(
            f"/api/v1/dictionary/{entry_id}",
            headers=HEADERS,
            json={"enabled": False},
        )
        assert toggled.status_code == 200
        assert toggled.json()["enabled"] is False

        # Export & import
        exported = client.get("/api/v1/dictionary/export", headers=HEADERS)
        assert exported.status_code == 200
        assert exported.json()["count"] == 1

        imported = client.post(
            "/api/v1/dictionary/import",
            headers=HEADERS,
            json={
                "entries": [
                    {
                        "original_word": "vaani flow",
                        "preferred_spelling": "VaaniFlow",
                        "language": "hi-en",
                    },
                    {
                        "original_word": "fast api",
                        "preferred_spelling": "FastAPI",
                        "language": "hi-en",
                        "category": "tech",
                    },
                ]
            },
        )
        assert imported.status_code == 200
        assert imported.json() == {"added": 1, "skipped": 1}

        deleted = client.delete(f"/api/v1/dictionary/{entry_id}", headers=HEADERS)
        assert deleted.status_code == 200


def test_corrections_app_modes_and_refinement_preview_endpoints(tmp_path: Path) -> None:
    with _make_client(tmp_path) as client:
        profiles = client.get("/api/v1/stt/profiles", headers=HEADERS)
        assert profiles.status_code == 200
        assert profiles.json()["default_profile_id"] == "balanced"
        assert len(profiles.json()["profiles"]) == 3

        modes = client.get("/api/v1/refinement/modes", headers=HEADERS)
        assert modes.status_code == 200
        assert len(modes.json()["modes"]) == 5

        rule = client.post(
            "/api/v1/corrections",
            headers=HEADERS,
            json={
                "wrong_phrase": "post gres",
                "preferred_text": "PostgreSQL",
                "language": "hi-en",
                "priority": 10,
            },
        )
        assert rule.status_code == 201
        rule_id = rule.json()["id"]

        preview = client.post(
            "/api/v1/refinement/preview",
            headers=HEADERS,
            json={
                "text": "um we use post gres in production",
                "mode": "professional",
                "language": "hi-en",
            },
        )
        assert preview.status_code == 200
        body = preview.json()
        assert body["refined_text"] == "We use PostgreSQL in production."
        assert body["applied_rules"] == ["post gres -> PostgreSQL"]

        # App mode mapping
        mapped = client.put(
            "/api/v1/app-modes/notepad.exe",
            headers=HEADERS,
            json={"writing_mode": "professional"},
        )
        assert mapped.status_code == 200
        assert mapped.json()["writing_mode"] == "professional"

        listed = client.get("/api/v1/app-modes", headers=HEADERS)
        assert listed.status_code == 200
        assert listed.json()["total"] == 1

        # Cleanup
        assert client.delete("/api/v1/app-modes/notepad.exe", headers=HEADERS).status_code == 200
        assert client.delete(f"/api/v1/corrections/{rule_id}", headers=HEADERS).status_code == 200


def test_repetition_loop_detector_flags_hallucinations_only() -> None:
    # Exact user-reported Whisper hallucination pattern must be flagged
    hallucinated = (
        "Jai hin jai bharat mera naam ronak Sharma hai teekha raha hai, "
        "school teacher teekha raha hai school teacher teekha raha hai "
        "school teacher teekha raha hai school teacher teekha raha hai"
    )
    assert detect_repetition_loop(hallucinated) is True

    # Normal speech and intentional short repetitions must NOT be flagged
    assert detect_repetition_loop("I am very very happy with this clean result.") is False
    assert detect_repetition_loop("No no no, please wait a moment before sending.") is False
    assert (
        detect_repetition_loop(
            "Create a REST API using FastAPI, PostgreSQL, and JWT authentication."
        )
        is False
    )


def test_profiles_include_anti_repetition_decoder_guards() -> None:
    for profile in INFERENCE_PROFILES.values():
        assert profile.condition_on_previous_text is False
        assert profile.temperature == (0.0,)
        assert 1.1 <= profile.repetition_penalty <= 1.25
        assert profile.no_repeat_ngram_size == 3
