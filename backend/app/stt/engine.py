"""Offline-first local Faster Whisper (CTranslate2 CPU INT8) inference engine.

Strictly enforces local-only loading (`local_files_only=True`) and disables
implicit remote downloads. Uses single active model residency and controlled
CPU thread counts to keep 8 GB RAM laptops responsive.
"""

from __future__ import annotations

import gc
import logging
import os
import re
import threading
import time
from dataclasses import dataclass
from typing import Any

from app.audio.processing import ProcessedAudio, normalize_transcript_text
from app.audio.transliterate import devanagari_to_hinglish, has_devanagari
from app.core.paths import normalize_local_path
from app.stt.models import ModelManager
from app.stt.profiles import InferenceProfile, get_inference_profile
from app.stt.script_guard import has_unexpected_script

logger = logging.getLogger("vaaniflow.stt.engine")

# Enforce offline safety env flags for Hugging Face Hub during local inference
os.environ.setdefault("HF_HUB_DISABLE_TELEMETRY", "1")


def detect_repetition_loop(text: str) -> bool:
    """Detect abnormal Whisper autoregressive phrase-repetition loops.

    Conservative by design: legitimate short repetitions such as 'very very good'
    or 'no no no' are NOT flagged. Only flags:
      1) Any 3-8 word n-gram repeated >= 3 times consecutively, OR
      2) Any 3-6 word n-gram occurring >= 4 times and covering >= 45% of words
         in an utterance with >= 12 words.
    """
    if not text:
        return False
    tokens = re.findall(r"[\w\u0900-\u097f]+", text.lower())
    n = len(tokens)
    if n < 9:
        return False

    # Check consecutive repeated n-grams (length 3..8)
    for k in range(3, 9):
        if n < k * 3:
            continue
        i = 0
        while i + k * 3 <= n:
            phrase = tokens[i : i + k]
            if tokens[i + k : i + 2 * k] == phrase and tokens[i + 2 * k : i + 3 * k] == phrase:
                return True
            i += 1

    # Check dominant repeated n-grams across the utterance (length 3..6)
    if n >= 12:
        for k in range(3, 7):
            counts: dict[tuple[str, ...], int] = {}
            for i in range(n - k + 1):
                gram = tuple(tokens[i : i + k])
                counts[gram] = counts.get(gram, 0) + 1
            max_count = max(counts.values()) if counts else 0
            if max_count >= 4 and (max_count * k) / n >= 0.45:
                return True

    return False


@dataclass(frozen=True)
class TranscriptionResult:
    text: str
    raw_text: str
    detected_language: str | None
    language_probability: float | None
    audio_duration_seconds: float
    processing_duration_ms: float
    real_time_factor: float
    model_id: str
    model_revision: str
    vad_used: bool
    segment_count: int
    repetition_detected: bool = False
    repetition_retried: bool = False
    unexpected_script: bool = False


class LocalModelNotInstalledError(RuntimeError):
    """Raised when attempting local transcription for a model not yet downloaded."""


class FasterWhisperEngine:
    """Thread-safe, lazy-loaded single-model CPU INT8 Faster Whisper engine."""

    def __init__(
        self,
        model_manager: ModelManager,
        *,
        cpu_threads: int = 4,
        compute_type: str = "int8",
        idle_unload_seconds: int = 300,
    ) -> None:
        self._model_manager = model_manager
        self._cpu_threads = max(1, min(cpu_threads, 8))
        self._compute_type = compute_type
        self._idle_unload_seconds = idle_unload_seconds

        self._lock = threading.RLock()
        self._model: Any = None
        self._active_model_id: str | None = None
        self._active_model_revision: str | None = None
        self._last_used_at: float | None = None
        self._loading: bool = False
        self._load_duration_ms: float | None = None

    @property
    def active_model_id(self) -> str | None:
        with self._lock:
            return self._active_model_id

    @property
    def cpu_threads(self) -> int:
        return self._cpu_threads

    @property
    def compute_type(self) -> str:
        return self._compute_type

    def get_state(self) -> dict[str, Any]:
        with self._lock:
            loaded = self._model is not None
            return {
                "engine": "faster-whisper",
                "device": "cpu",
                "compute_type": self._compute_type,
                "cpu_threads": self._cpu_threads,
                "offline_only": True,
                "model_loaded": loaded,
                "loading": self._loading,
                "active_model_id": self._active_model_id,
                "active_model_revision": self._active_model_revision,
                "load_duration_ms": self._load_duration_ms,
                "idle_unload_seconds": self._idle_unload_seconds,
            }

    def is_runtime_available(self) -> bool:
        try:
            import faster_whisper  # noqa: F401
            import numpy  # noqa: F401
            return True
        except ImportError:
            return False

    def load_model(self, model_id: str) -> dict[str, Any]:
        spec = self._model_manager.get_spec(model_id)
        if not self._model_manager.is_installed(spec.id):
            raise LocalModelNotInstalledError(
                f"Model '{spec.id}' is not installed locally. Download it first in Settings."
            )

        with self._lock:
            if self._model is not None and self._active_model_id == spec.id:
                self._last_used_at = time.monotonic()
                return self.get_state()

            # Unload previous model first to preserve single-model residency on 8 GB RAM
            self._unload_locked()
            self._loading = True

        model_path = normalize_local_path(self._model_manager.get_model_path(spec.id))
        start = time.perf_counter()
        try:
            from faster_whisper import WhisperModel

            model = WhisperModel(
                str(model_path),
                device="cpu",
                compute_type=self._compute_type,
                cpu_threads=self._cpu_threads,
                local_files_only=True,
            )
            elapsed_ms = round((time.perf_counter() - start) * 1000, 1)
            with self._lock:
                self._model = model
                self._active_model_id = spec.id
                self._active_model_revision = spec.revision
                self._last_used_at = time.monotonic()
                self._load_duration_ms = elapsed_ms
                self._loading = False
            logger.info(
                "Loaded local Whisper model %s (int8, threads=%d) in %.1f ms",
                spec.id,
                self._cpu_threads,
                elapsed_ms,
            )
            return self.get_state()
        except Exception:
            with self._lock:
                self._loading = False
            raise

    def unload_model(self) -> dict[str, Any]:
        with self._lock:
            self._unload_locked()
        return self.get_state()

    def _unload_locked(self) -> None:
        if self._model is not None:
            prev_id = self._active_model_id
            self._model = None
            self._active_model_id = None
            self._active_model_revision = None
            self._last_used_at = None
            gc.collect()
            logger.info("Unloaded local Whisper model %s", prev_id)

    def maybe_unload_idle(self) -> bool:
        if self._idle_unload_seconds <= 0:
            return False
        with self._lock:
            if self._model is None or self._last_used_at is None:
                return False
            if (time.monotonic() - self._last_used_at) >= self._idle_unload_seconds:
                self._unload_locked()
                return True
        return False

    def transcribe(
        self,
        audio: ProcessedAudio,
        *,
        model_id: str = "base",
        language: str | None = None,
        vad_filter: bool = True,
        beam_size: int | None = None,
        profile: InferenceProfile | None = None,
        raw_diagnostic: bool = False,
    ) -> TranscriptionResult:
        """Run offline Faster Whisper transcription with Silero VAD on preprocessed audio."""
        # Skip expensive inference on silence-only audio
        if audio.is_silent:
            return TranscriptionResult(
                text="",
                raw_text="",
                detected_language=language,
                language_probability=None,
                audio_duration_seconds=audio.duration_seconds,
                processing_duration_ms=0.0,
                real_time_factor=0.0,
                model_id=model_id,
                model_revision="main",
                vad_used=True,
                segment_count=0,
            )

        active_profile = profile or get_inference_profile(None)
        effective_beam = beam_size if beam_size is not None else active_profile.beam_size

        self.load_model(model_id)

        with self._lock:
            model = self._model
            active_id = self._active_model_id or model_id
            active_rev = self._active_model_revision or "main"
            self._last_used_at = time.monotonic()

        import numpy as np

        audio_array = np.asarray(audio.samples, dtype=np.float32)

        # Explicit language mapping WITHOUT poisoned hardcoded personal prompts.
        # In raw_diagnostic mode we preserve exact Whisper output verbatim (no transliteration).
        whisper_lang: str | None = None
        initial_prompt: str | None = None
        transliterate_to_roman = False

        if language == "en":
            whisper_lang = "en"
        elif language == "hi":
            whisper_lang = "hi"
        elif language == "hi-en":
            whisper_lang = "hi"
            # Hinglish Swift outputs native Roman script directly; bypass transliteration
            transliterate_to_roman = (not raw_diagnostic) and (active_id != "hinglish-swift")
        elif language == "auto":
            whisper_lang = None

        start = time.perf_counter()
        segments_iter, info = model.transcribe(
            audio_array,
            language=whisper_lang,
            task="transcribe",
            beam_size=effective_beam,
            best_of=active_profile.best_of,
            temperature=active_profile.temperature,
            repetition_penalty=active_profile.repetition_penalty,
            no_repeat_ngram_size=active_profile.no_repeat_ngram_size,
            compression_ratio_threshold=active_profile.compression_ratio_threshold,
            log_prob_threshold=active_profile.log_prob_threshold,
            no_speech_threshold=active_profile.no_speech_threshold,
            initial_prompt=initial_prompt,
            vad_filter=vad_filter,
            vad_parameters={
                "min_silence_duration_ms": active_profile.vad_min_silence_ms,
                "speech_pad_ms": active_profile.vad_speech_pad_ms,
            },
            condition_on_previous_text=active_profile.condition_on_previous_text,
        )

        texts: list[str] = []
        for seg in segments_iter:
            part = seg.text.strip()
            if not part:
                continue
            # Skip high-confidence non-speech hallucination segments conservatively
            no_speech_prob = getattr(seg, "no_speech_prob", 0.0) or 0.0
            avg_logprob = getattr(seg, "avg_logprob", 0.0) or 0.0
            if no_speech_prob > 0.85 and avg_logprob < -1.0:
                continue
            texts.append(part)

        raw_text = " ".join(texts).strip()
        repetition_detected = detect_repetition_loop(raw_text)
        unexpected_script = has_unexpected_script(raw_text, language)
        repetition_retried = False

        # One safe retry with stricter anti-hallucination settings if a loop OR
        # unexpected script (e.g. Arabic/Urdu in English/Hinglish mode) is detected.
        if repetition_detected or unexpected_script:
            repetition_retried = True
            retry_lang = None if (unexpected_script and language == "hi-en") else whisper_lang
            logger.warning(
                "Hallucination guard triggered on model=%s (loop=%s, unexpected_script=%s); "
                "running single safe retry (lang=%s).",
                active_id,
                repetition_detected,
                unexpected_script,
                retry_lang,
            )
            retry_iter, retry_info = model.transcribe(
                audio_array,
                language=retry_lang,
                task="transcribe",
                beam_size=1,
                best_of=1,
                temperature=0.0,
                repetition_penalty=1.22,
                no_repeat_ngram_size=3,
                compression_ratio_threshold=1.8,
                log_prob_threshold=-1.0,
                no_speech_threshold=0.6,
                initial_prompt=None,
                vad_filter=True,
                vad_parameters={
                    "min_silence_duration_ms": 300,
                    "speech_pad_ms": 200,
                },
                condition_on_previous_text=False,
            )
            retry_texts: list[str] = []
            for seg in retry_iter:
                part = seg.text.strip()
                if part:
                    retry_texts.append(part)
            retry_raw = " ".join(retry_texts).strip()
            retry_has_loop = detect_repetition_loop(retry_raw)
            retry_bad_script = has_unexpected_script(retry_raw, language)
            if retry_raw and (
                (unexpected_script and not retry_bad_script)
                or (not retry_has_loop and not retry_bad_script)
                or len(retry_raw) < len(raw_text)
            ):
                raw_text = retry_raw
                texts = retry_texts
                info = retry_info
                repetition_detected = retry_has_loop
                unexpected_script = retry_bad_script

        elapsed_ms = round((time.perf_counter() - start) * 1000, 1)
        if raw_diagnostic:
            normalized_text = raw_text
        else:
            normalized_text = normalize_transcript_text(raw_text)
            if transliterate_to_roman and has_devanagari(normalized_text):
                normalized_text = devanagari_to_hinglish(normalized_text)
        rtf = (
            round((elapsed_ms / 1000.0) / audio.duration_seconds, 3)
            if audio.duration_seconds > 0
            else 0.0
        )

        with self._lock:
            self._last_used_at = time.monotonic()

        return TranscriptionResult(
            text=normalized_text,
            raw_text=raw_text,
            detected_language=getattr(info, "language", whisper_lang),
            language_probability=round(float(getattr(info, "language_probability", 0.0)), 3)
            if getattr(info, "language_probability", None) is not None
            else None,
            audio_duration_seconds=audio.duration_seconds,
            processing_duration_ms=elapsed_ms,
            real_time_factor=rtf,
            model_id=active_id,
            model_revision=active_rev,
            vad_used=vad_filter,
            segment_count=len(texts),
            repetition_detected=repetition_detected,
            repetition_retried=repetition_retried,
            unexpected_script=unexpected_script,
        )
