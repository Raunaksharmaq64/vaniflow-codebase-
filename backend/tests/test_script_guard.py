"""Phase 7.4.3 tests for unexpected-script guard and 44.1/48 kHz audio duration integrity."""

from __future__ import annotations

import io
import math
import struct
import wave

from app.audio.processing import decode_and_preprocess_audio
from app.stt.script_guard import (
    has_disallowed_devanagari,
    has_unexpected_script,
    validate_output_script,
)


def _make_sine_wav(sample_rate: int, duration_seconds: float, amp: float = 0.25) -> bytes:
    n = int(round(sample_rate * duration_seconds))
    buf = io.BytesIO()
    with wave.open(buf, "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(sample_rate)
        frames = bytearray()
        for i in range(n):
            sample = math.sin(2 * math.pi * 440 * i / sample_rate) * amp
            v = int(max(-1.0, min(1.0, sample)) * 32767)
            frames.extend(struct.pack("<h", v))
        wf.writeframes(bytes(frames))
    return buf.getvalue()


def test_script_guard_blocks_arabic_urdu_cyrillic_and_cjk() -> None:
    sample = "halo my name is تحال حاللو مر"
    assert has_unexpected_script(sample, "en") is True
    assert has_unexpected_script(sample, "hi-en") is True
    ok, reason = validate_output_script(sample, "hi-en")
    assert ok is False
    assert reason is not None

    assert has_unexpected_script("Привет мир", "en") is True
    assert has_unexpected_script("你好世界", "hi-en") is True


def test_script_guard_allows_clean_english_hinglish_and_hindi() -> None:
    eng = "Hello everyone, my name is Raunak Sharma."
    hinglish = "Hello dosto, mera naam Raunak Sharma hai."
    hindi = "मेरा नाम रौनक शर्मा है।"

    assert validate_output_script(eng, "en") == (True, None)
    assert validate_output_script(hinglish, "hi-en") == (True, None)
    assert validate_output_script(hindi, "hi") == (True, None)
    assert has_disallowed_devanagari(hindi, "en") is True


def test_audio_duration_preserved_at_16k_44k1_and_48k() -> None:
    for sr in (16_000, 44_100, 48_000):
        wav_bytes = _make_sine_wav(sr, 3.0)
        processed = decode_and_preprocess_audio(wav_bytes)
        assert processed.sample_rate == 16_000
        assert abs(processed.duration_seconds - 3.0) < 0.02
        assert processed.is_silent is False
