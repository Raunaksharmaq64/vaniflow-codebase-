"""Reusable local audio validation, conversion, resampling, and diagnostics.

Supports uncompressed WAV (PCM 16-bit / 32-bit float / 8-bit) and raw 16 kHz mono PCM16.
Enforces strict byte size, sample rate, and duration bounds to protect 8 GB RAM laptops.
"""

from __future__ import annotations

import io
import math
import struct
import wave
from dataclasses import dataclass

TARGET_SAMPLE_RATE = 16_000
MAX_AUDIO_BYTES = 25 * 1024 * 1024  # 25 MB hard upload cap
MAX_DURATION_SECONDS = 300.0  # 5 minutes max per recording
MIN_DURATION_SECONDS = 0.25  # 250 ms minimum
ALLOWED_SAMPLE_RATES = (8_000, 11_025, 16_000, 22_050, 24_000, 32_000, 44_100, 48_000)


class AudioValidationError(ValueError):
    """Raised when uploaded audio is malformed, unsupported, or exceeds safe limits."""


@dataclass(frozen=True)
class ProcessedAudio:
    """Validated mono 16 kHz float32 PCM samples normalized to [-1.0, 1.0]."""

    samples: list[float]  # Also usable as numpy float32 array via to_numpy()
    sample_rate: int
    duration_seconds: float
    original_sample_rate: int
    original_channels: int
    rms: float
    peak: float
    is_silent: bool
    is_clipping: bool
    source_format: str


def _clamp(value: float, lo: float = -1.0, hi: float = 1.0) -> float:
    if value < lo:
        return lo
    if value > hi:
        return hi
    return value


def _resample_linear(samples: list[float], src_rate: int, dst_rate: int) -> list[float]:
    """Anti-aliased resampling using a windowed-sinc low-pass filter before downsampling."""
    if src_rate == dst_rate or not samples:
        return samples

    try:
        import numpy as np

        arr = np.asarray(samples, dtype=np.float32)
        if src_rate > dst_rate:
            # Anti-aliasing low-pass FIR filter (cutoff at 0.45 * dst_rate to prevent folding)
            cutoff = 0.45 * (dst_rate / float(src_rate))
            num_taps = 63
            n = np.arange(num_taps, dtype=np.float32) - (num_taps - 1) / 2.0
            sinc = 2.0 * cutoff * np.sinc(2.0 * cutoff * n)
            window = np.hanning(num_taps).astype(np.float32)
            kernel = sinc * window
            kernel /= np.sum(kernel)
            arr = np.convolve(arr, kernel, mode="same").astype(np.float32)

        out_len = max(1, int(round(len(arr) * (dst_rate / float(src_rate)))))
        src_idx = np.linspace(0.0, len(arr) - 1, num=out_len, dtype=np.float32)
        resampled = np.interp(src_idx, np.arange(len(arr), dtype=np.float32), arr)
        return resampled.astype(np.float32).tolist()
    except Exception:
        # Pure-Python fallback
        ratio = src_rate / dst_rate
        out_len = max(1, int(round(len(samples) / ratio)))
        out: list[float] = [0.0] * out_len
        max_idx = len(samples) - 1
        for i in range(out_len):
            pos = i * ratio
            idx = int(pos)
            if idx >= max_idx:
                out[i] = samples[max_idx]
            else:
                frac = pos - idx
                out[i] = samples[idx] * (1.0 - frac) + samples[idx + 1] * frac
        return out


def decode_and_preprocess_audio(
    raw_bytes: bytes,
    *,
    content_type: str | None = None,
    pcm_sample_rate: int | None = None,
    silence_rms_threshold: float = 0.004,
) -> ProcessedAudio:
    """Validate, decode, convert to mono, resample to 16 kHz, and analyze audio."""
    if not raw_bytes:
        raise AudioValidationError("Audio payload is empty.")
    if len(raw_bytes) > MAX_AUDIO_BYTES:
        raise AudioValidationError(
            f"Audio payload exceeds maximum size of {MAX_AUDIO_BYTES // (1024 * 1024)} MB."
        )

    is_wav = raw_bytes[:4] == b"RIFF" and raw_bytes[8:12] == b"WAVE"
    if is_wav:
        samples, src_rate, channels = _decode_wav(raw_bytes)
        source_format = "wav"
    elif content_type and "pcm" in content_type.lower():
        src_rate = pcm_sample_rate or TARGET_SAMPLE_RATE
        if src_rate not in ALLOWED_SAMPLE_RATES:
            raise AudioValidationError(f"Unsupported PCM sample rate: {src_rate} Hz.")
        if len(raw_bytes) % 2 != 0:
            raise AudioValidationError("PCM16 payload byte length must be even.")
        count = len(raw_bytes) // 2
        ints = struct.unpack(f"<{count}h", raw_bytes)
        samples = [v / 32768.0 for v in ints]
        channels = 1
        source_format = "pcm16"
    else:
        raise AudioValidationError(
            "Unsupported audio format. Send uncompressed WAV (audio/wav) or raw PCM16 (audio/pcm)."
        )

    duration = len(samples) / float(src_rate) if src_rate > 0 else 0.0
    if duration < MIN_DURATION_SECONDS:
        raise AudioValidationError(
            f"Recording is too short ({duration:.2f}s). Minimum is {MIN_DURATION_SECONDS:.2f}s."
        )
    if duration > MAX_DURATION_SECONDS:
        raise AudioValidationError(
            f"Recording exceeds maximum duration ({MAX_DURATION_SECONDS:.0f}s)."
        )

    mono_16k = _resample_linear(samples, src_rate, TARGET_SAMPLE_RATE)
    if not mono_16k:
        raise AudioValidationError("Decoded audio contains no samples.")

    sq_sum = 0.0
    peak = 0.0
    clipping_count = 0
    for s in mono_16k:
        a = abs(s)
        sq_sum += s * s
        if a > peak:
            peak = a
        if a >= 0.995:
            clipping_count += 1

    rms = math.sqrt(sq_sum / len(mono_16k))
    is_silent = rms < silence_rms_threshold
    is_clipping = (clipping_count / len(mono_16k)) > 0.005

    return ProcessedAudio(
        samples=mono_16k,
        sample_rate=TARGET_SAMPLE_RATE,
        duration_seconds=round(len(mono_16k) / float(TARGET_SAMPLE_RATE), 3),
        original_sample_rate=src_rate,
        original_channels=channels,
        rms=round(rms, 6),
        peak=round(peak, 6),
        is_silent=is_silent,
        is_clipping=is_clipping,
        source_format=source_format,
    )


def _decode_wav(raw_bytes: bytes) -> tuple[list[float], int, int]:
    try:
        with wave.open(io.BytesIO(raw_bytes), "rb") as wf:
            channels = wf.getnchannels()
            sample_width = wf.getsampwidth()
            sample_rate = wf.getframerate()
            frame_count = wf.getnframes()

            if channels < 1 or channels > 2:
                raise AudioValidationError(f"Unsupported channel count: {channels}.")
            if sample_rate not in ALLOWED_SAMPLE_RATES:
                raise AudioValidationError(f"Unsupported sample rate: {sample_rate} Hz.")
            if sample_width not in (1, 2, 4):
                raise AudioValidationError(f"Unsupported WAV sample width: {sample_width * 8}-bit.")

            max_frames = int(sample_rate * MAX_DURATION_SECONDS)
            if frame_count > max_frames:
                raise AudioValidationError(
                    f"Recording exceeds maximum duration ({MAX_DURATION_SECONDS:.0f}s)."
                )

            frames = wf.readframes(frame_count)
    except wave.Error as exc:
        raise AudioValidationError(f"Malformed WAV audio: {exc}") from exc

    expected_bytes = frame_count * channels * sample_width
    if len(frames) < expected_bytes:
        raise AudioValidationError("Truncated WAV audio data.")

    total_samples = frame_count * channels
    if sample_width == 2:
        raw_vals = struct.unpack(f"<{total_samples}h", frames[:expected_bytes])
        normalized = [v / 32768.0 for v in raw_vals]
    elif sample_width == 1:
        normalized = [(b - 128) / 128.0 for b in frames[:expected_bytes]]
    else:
        raw_vals = struct.unpack(f"<{total_samples}i", frames[:expected_bytes])
        normalized = [_clamp(v / 2147483648.0) for v in raw_vals]

    if channels == 1:
        return normalized, sample_rate, channels

    # Downmix stereo to mono by averaging channels
    mono = [
        (normalized[i] + normalized[i + 1]) * 0.5
        for i in range(0, len(normalized) - 1, 2)
    ]
    return mono, sample_rate, channels


def normalize_transcript_text(text: str) -> str:
    """Deterministic transcript normalization without altering meaning or script."""
    if not text:
        return ""
    cleaned_chars = [
        ch for ch in text.replace("\r\n", "\n").replace("\r", "\n")
        if ch in ("\n", "\t") or ord(ch) >= 32
    ]
    lines = [" ".join(line.split()) for line in "".join(cleaned_chars).split("\n")]
    return "\n".join(line for line in lines if line).strip()
