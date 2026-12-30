"""Configurable Faster Whisper inference profiles tuned for Ryzen 5 / 8 GB RAM.

Includes anti-hallucination decoder guards verified against faster-whisper 1.2.1:
- condition_on_previous_text=False
- temperature=(0.0,) to prevent random sampling loops
- repetition_penalty (1.12 - 1.20)
- no_repeat_ngram_size=3 to block repeated phrase loops
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any


@dataclass(frozen=True)
class InferenceProfile:
    id: str
    display_name: str
    description: str
    beam_size: int
    best_of: int
    temperature: tuple[float, ...]
    repetition_penalty: float
    no_repeat_ngram_size: int
    compression_ratio_threshold: float
    log_prob_threshold: float
    no_speech_threshold: float
    vad_min_silence_ms: int
    vad_speech_pad_ms: int
    condition_on_previous_text: bool

    def to_dict(self) -> dict[str, Any]:
        return {
            "id": self.id,
            "display_name": self.display_name,
            "description": self.description,
            "beam_size": self.beam_size,
            "best_of": self.best_of,
            "temperature": list(self.temperature),
            "repetition_penalty": self.repetition_penalty,
            "no_repeat_ngram_size": self.no_repeat_ngram_size,
            "vad_min_silence_ms": self.vad_min_silence_ms,
            "vad_speech_pad_ms": self.vad_speech_pad_ms,
        }


INFERENCE_PROFILES: dict[str, InferenceProfile] = {
    "fast": InferenceProfile(
        id="fast",
        display_name="Fast",
        description="Lowest latency for short everyday dictation.",
        beam_size=1,
        best_of=1,
        temperature=(0.0,),
        repetition_penalty=1.12,
        no_repeat_ngram_size=3,
        compression_ratio_threshold=2.1,
        log_prob_threshold=-1.0,
        no_speech_threshold=0.6,
        vad_min_silence_ms=350,
        vad_speech_pad_ms=220,
        condition_on_previous_text=False,
    ),
    "balanced": InferenceProfile(
        id="balanced",
        display_name="Balanced",
        description="Recommended trade-off between accuracy, anti-repetition, and responsiveness.",
        beam_size=3,
        best_of=3,
        temperature=(0.0,),
        repetition_penalty=1.15,
        no_repeat_ngram_size=3,
        compression_ratio_threshold=2.0,
        log_prob_threshold=-1.0,
        no_speech_threshold=0.6,
        vad_min_silence_ms=400,
        vad_speech_pad_ms=250,
        condition_on_previous_text=False,
    ),
    "accuracy": InferenceProfile(
        id="accuracy",
        display_name="Accuracy",
        description="Higher decoding search with stronger repetition suppression.",
        beam_size=5,
        best_of=5,
        temperature=(0.0,),
        repetition_penalty=1.2,
        no_repeat_ngram_size=3,
        compression_ratio_threshold=1.9,
        log_prob_threshold=-0.8,
        no_speech_threshold=0.55,
        vad_min_silence_ms=450,
        vad_speech_pad_ms=280,
        condition_on_previous_text=False,
    ),
}

DEFAULT_PROFILE_ID = "balanced"


def get_inference_profile(profile_id: str | None) -> InferenceProfile:
    if not profile_id:
        return INFERENCE_PROFILES[DEFAULT_PROFILE_ID]
    key = profile_id.strip().lower()
    if key not in INFERENCE_PROFILES:
        raise ValueError(
            f"Unknown inference profile '{profile_id}'. "
            f"Allowed: {', '.join(INFERENCE_PROFILES.keys())}."
        )
    return INFERENCE_PROFILES[key]
