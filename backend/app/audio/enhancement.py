"""Conservative offline audio enhancement for laptop microphones.

Applies only safe deterministic steps:
- DC offset removal (centers waveform around 0.0)
- Gentle peak gain normalization (only boosts quiet non-clipping audio up to 0.72 peak)
Never applies destructive noise gating that strips quiet consonants.
"""

from __future__ import annotations

import math
from dataclasses import dataclass

from app.audio.processing import ProcessedAudio

TARGET_PEAK = 0.72
MAX_GAIN = 4.0  # Never amplify silence/noise excessively
MIN_SPEECH_PEAK = 0.03


@dataclass(frozen=True)
class EnhancementReport:
    applied: bool
    dc_offset_removed: float
    gain_applied: float
    original_rms: float
    enhanced_rms: float
    original_peak: float
    enhanced_peak: float


def enhance_audio(audio: ProcessedAudio) -> tuple[ProcessedAudio, EnhancementReport]:
    """Return conservatively enhanced audio plus measurable diagnostics."""
    samples = audio.samples
    if not samples or audio.is_silent:
        return audio, EnhancementReport(
            applied=False,
            dc_offset_removed=0.0,
            gain_applied=1.0,
            original_rms=audio.rms,
            enhanced_rms=audio.rms,
            original_peak=audio.peak,
            enhanced_peak=audio.peak,
        )

    n = len(samples)
    mean = sum(samples) / n
    centered = [s - mean for s in samples] if abs(mean) > 1e-4 else list(samples)

    peak = max(abs(s) for s in centered)
    gain = 1.0
    if not audio.is_clipping and MIN_SPEECH_PEAK <= peak < TARGET_PEAK:
        gain = min(MAX_GAIN, TARGET_PEAK / peak)

    out = [max(-1.0, min(1.0, s * gain)) for s in centered] if gain != 1.0 else centered

    new_peak = max(abs(s) for s in out)
    new_rms = math.sqrt(sum(s * s for s in out) / n)
    changed = abs(mean) > 1e-4 or gain != 1.0

    enhanced = ProcessedAudio(
        samples=out,
        sample_rate=audio.sample_rate,
        duration_seconds=audio.duration_seconds,
        original_sample_rate=audio.original_sample_rate,
        original_channels=audio.original_channels,
        rms=round(new_rms, 6),
        peak=round(new_peak, 6),
        is_silent=new_rms < 0.004,
        is_clipping=audio.is_clipping,
        source_format=audio.source_format,
    )
    report = EnhancementReport(
        applied=changed,
        dc_offset_removed=round(mean, 6),
        gain_applied=round(gain, 3),
        original_rms=audio.rms,
        enhanced_rms=enhanced.rms,
        original_peak=audio.peak,
        enhanced_peak=enhanced.peak,
    )
    return enhanced, report
