"""Bounded background job manager for local CPU speech transcription.

Runs inference on a single controlled worker thread so the FastAPI event loop
remains completely responsive. Enforces queue bounds, backpressure, cancellation,
and clean shutdown without spawning orphan worker processes.
"""

from __future__ import annotations

import contextlib
import logging
import queue
import threading
import uuid
from dataclasses import dataclass
from datetime import UTC, datetime
from typing import Any, Literal

from app.audio.enhancement import enhance_audio
from app.audio.processing import ProcessedAudio
from app.refinement.pipeline import CorrectionRuleData, RefinementPipeline
from app.repositories.corrections_repo import CorrectionsRepository
from app.repositories.dictionary_repo import DictionaryRepository
from app.repositories.transcripts_repo import TranscriptsRepository
from app.stt.engine import FasterWhisperEngine, LocalModelNotInstalledError
from app.stt.profiles import DEFAULT_PROFILE_ID, get_inference_profile

logger = logging.getLogger("vaaniflow.stt.jobs")

JobState = Literal["queued", "model_loading", "transcribing", "completed", "cancelled", "failed"]


class QueueFullError(RuntimeError):
    """Raised when the bounded inference queue is at capacity."""


@dataclass
class TranscriptionJob:
    id: str
    session_id: str | None
    model_id: str
    requested_language: str
    status: JobState
    created_at: str
    started_at: str | None = None
    completed_at: str | None = None
    cancel_requested: bool = False
    error: str | None = None
    error_category: str | None = None
    result: dict[str, Any] | None = None
    transcript_id: str | None = None

    def to_dict(self) -> dict[str, Any]:
        return {
            "id": self.id,
            "session_id": self.session_id,
            "model_id": self.model_id,
            "requested_language": self.requested_language,
            "status": self.status,
            "created_at": self.created_at,
            "started_at": self.started_at,
            "completed_at": self.completed_at,
            "error": self.error,
            "error_category": self.error_category,
            "result": self.result,
            "transcript_id": self.transcript_id,
        }


@dataclass
class _QueuedTask:
    job: TranscriptionJob
    audio: ProcessedAudio
    vad_filter: bool
    save_to_history: bool
    privacy_mode: bool
    profile_id: str = DEFAULT_PROFILE_ID
    refinement_mode: str = "clean"
    enhance_audio_enabled: bool = True
    raw_diagnostic: bool = False


class TranscriptionJobManager:
    """Single-worker bounded transcription queue with safe cancellation."""

    def __init__(
        self,
        engine: FasterWhisperEngine,
        transcripts_repo: TranscriptsRepository,
        *,
        dictionary_repo: DictionaryRepository | None = None,
        corrections_repo: CorrectionsRepository | None = None,
        refinement_pipeline: RefinementPipeline | None = None,
        max_queue_size: int = 4,
        max_tracked_jobs: int = 100,
    ) -> None:
        self._engine = engine
        self._transcripts_repo = transcripts_repo
        self._dictionary_repo = dictionary_repo
        self._corrections_repo = corrections_repo
        self._refinement_pipeline = refinement_pipeline or RefinementPipeline()
        self._max_queue_size = max(1, max_queue_size)
        self._max_tracked_jobs = max(10, max_tracked_jobs)
        self._queue: queue.Queue[_QueuedTask | None] = queue.Queue(maxsize=self._max_queue_size)
        self._jobs: dict[str, TranscriptionJob] = {}
        self._lock = threading.Lock()
        self._shutdown = False
        self._worker = threading.Thread(
            target=self._worker_loop,
            name="vf-stt-worker",
            daemon=True,
        )
        self._worker.start()

    def submit(
        self,
        audio: ProcessedAudio,
        *,
        model_id: str,
        requested_language: str = "hi-en",
        vad_filter: bool = True,
        save_to_history: bool = False,
        privacy_mode: bool = True,
        session_id: str | None = None,
        profile_id: str = DEFAULT_PROFILE_ID,
        refinement_mode: str = "clean",
        enhance_audio_enabled: bool = True,
        raw_diagnostic: bool = False,
    ) -> TranscriptionJob:
        job = TranscriptionJob(
            id=f"tx-{uuid.uuid4().hex[:12]}",
            session_id=session_id,
            model_id=model_id,
            requested_language=requested_language,
            status="queued",
            created_at=datetime.now(UTC).isoformat(),
        )
        task = _QueuedTask(
            job=job,
            audio=audio,
            vad_filter=vad_filter,
            save_to_history=save_to_history,
            privacy_mode=privacy_mode,
            profile_id=profile_id,
            refinement_mode=refinement_mode,
            enhance_audio_enabled=enhance_audio_enabled,
            raw_diagnostic=raw_diagnostic,
        )
        with self._lock:
            if self._shutdown:
                raise RuntimeError("Transcription worker is shutting down.")
            try:
                self._queue.put_nowait(task)
            except queue.Full as exc:
                raise QueueFullError(
                    f"Transcription queue is full (max {self._max_queue_size}). Please wait."
                ) from exc
            self._jobs[job.id] = job
            self._prune_completed_jobs_locked()
        return job

    def _prune_completed_jobs_locked(self) -> None:
        """Evict oldest finished jobs so long-running sessions never leak memory."""
        if len(self._jobs) <= self._max_tracked_jobs:
            return
        terminal = ("completed", "cancelled", "failed")
        overflow = len(self._jobs) - self._max_tracked_jobs
        for job_id in list(self._jobs.keys()):
            if overflow <= 0:
                break
            if self._jobs[job_id].status in terminal:
                del self._jobs[job_id]
                overflow -= 1

    def get_job(self, job_id: str) -> TranscriptionJob | None:
        with self._lock:
            return self._jobs.get(job_id)

    def cancel_job(self, job_id: str) -> TranscriptionJob | None:
        with self._lock:
            job = self._jobs.get(job_id)
            if not job:
                return None
            if job.status == "queued":
                job.cancel_requested = True
                job.status = "cancelled"
                job.completed_at = datetime.now(UTC).isoformat()
            elif job.status in ("model_loading", "transcribing"):
                job.cancel_requested = True
            return job

    def get_stats(self) -> dict[str, Any]:
        with self._lock:
            active = sum(
                1 for j in self._jobs.values() if j.status in ("model_loading", "transcribing")
            )
            queued = sum(1 for j in self._jobs.values() if j.status == "queued")
            return {
                "worker_alive": self._worker.is_alive(),
                "queue_size": queued,
                "max_queue_size": self._max_queue_size,
                "active_jobs": active,
                "total_jobs_tracked": len(self._jobs),
            }

    def shutdown(self) -> None:
        with self._lock:
            self._shutdown = True
        with contextlib.suppress(queue.Full):
            self._queue.put_nowait(None)
        if self._worker.is_alive():
            self._worker.join(timeout=3.0)

    def _worker_loop(self) -> None:
        while True:
            try:
                task = self._queue.get(timeout=5.0)
            except queue.Empty:
                self._engine.maybe_unload_idle()
                continue

            if task is None:
                break

            job = task.job
            with self._lock:
                if job.cancel_requested:
                    job.status = "cancelled"
                    job.completed_at = datetime.now(UTC).isoformat()
                    continue
                job.status = "model_loading"
                job.started_at = datetime.now(UTC).isoformat()

            try:
                # Transition to transcribing (engine handles lazy load internally)
                with self._lock:
                    if job.cancel_requested:
                        job.status = "cancelled"
                        job.completed_at = datetime.now(UTC).isoformat()
                        continue
                    job.status = "transcribing"

                working_audio = task.audio
                audio_enhanced = False
                if (
                    not task.raw_diagnostic
                    and task.enhance_audio_enabled
                    and not working_audio.is_silent
                ):
                    working_audio, enh_report = enhance_audio(working_audio)
                    audio_enhanced = enh_report.applied

                profile = get_inference_profile(task.profile_id)
                result = self._engine.transcribe(
                    working_audio,
                    model_id=job.model_id,
                    language=job.requested_language,
                    vad_filter=task.vad_filter,
                    profile=profile,
                    raw_diagnostic=task.raw_diagnostic,
                )

                with self._lock:
                    if job.cancel_requested:
                        job.status = "cancelled"
                        job.completed_at = datetime.now(UTC).isoformat()
                        continue

                if task.raw_diagnostic:
                    final_text = result.raw_text
                    applied_rules: list[str] = []
                    norm_text = result.raw_text
                    ref_text = result.raw_text
                    ref_mode = "raw"
                    ref_provider = "none-diagnostic"
                else:
                    rules: list[CorrectionRuleData] = []
                    if self._dictionary_repo is not None:
                        for entry in self._dictionary_repo.list_entries(enabled_only=True):
                            if entry["language"] in (
                                job.requested_language,
                                "all",
                                "auto",
                                "hi-en",
                            ):
                                rules.append(
                                    CorrectionRuleData(
                                        wrong_phrase=str(entry["original_word"]),
                                        preferred_text=str(entry["preferred_spelling"]),
                                        case_sensitive=False,
                                        priority=50,
                                    )
                                )
                    if self._corrections_repo is not None:
                        for rule in self._corrections_repo.list_rules(enabled_only=True):
                            if rule["language"] in (
                                job.requested_language,
                                "all",
                                "auto",
                                "hi-en",
                            ):
                                rules.append(
                                    CorrectionRuleData(
                                        wrong_phrase=str(rule["wrong_phrase"]),
                                        preferred_text=str(rule["preferred_text"]),
                                        case_sensitive=bool(rule["case_sensitive"]),
                                        priority=int(rule["priority"]),
                                    )
                                )

                    refinement = self._refinement_pipeline.run(
                        raw_text=result.raw_text,
                        normalized_text=result.text,
                        mode=task.refinement_mode,
                        correction_rules=rules,
                    )
                    final_text = refinement.final_text
                    applied_rules = refinement.applied_rules
                    norm_text = refinement.normalized_text
                    ref_text = refinement.refined_text
                    ref_mode = refinement.mode
                    ref_provider = refinement.provider

                transcript_id: str | None = None
                if task.save_to_history and final_text:
                    record = self._transcripts_repo.create(
                        original_text=final_text,
                        detected_language=result.detected_language,
                        requested_language=job.requested_language,
                        stt_provider="faster_whisper",
                        refinement_provider=ref_provider,
                        model_id=result.model_id,
                        model_revision=result.model_revision,
                        audio_duration_ms=round(result.audio_duration_seconds * 1000, 1),
                        processing_duration_ms=result.processing_duration_ms,
                        session_id=job.session_id,
                        privacy_mode=task.privacy_mode,
                        status="completed",
                    )
                    transcript_id = str(record["id"])

                with self._lock:
                    job.result = {
                        "text": final_text,
                        "raw_text": result.raw_text,
                        "normalized_text": norm_text,
                        "refined_text": ref_text,
                        "refinement_mode": ref_mode,
                        "applied_rules": applied_rules,
                        "profile_id": profile.id,
                        "audio_enhanced": audio_enhanced,
                        "raw_diagnostic": task.raw_diagnostic,
                        "repetition_detected": result.repetition_detected,
                        "repetition_retried": result.repetition_retried,
                        "audio_rms": working_audio.rms,
                        "audio_peak": working_audio.peak,
                        "original_sample_rate": working_audio.original_sample_rate,
                        "detected_language": result.detected_language,
                        "language_probability": result.language_probability,
                        "audio_duration_seconds": result.audio_duration_seconds,
                        "processing_duration_ms": result.processing_duration_ms,
                        "real_time_factor": result.real_time_factor,
                        "model_id": result.model_id,
                        "vad_used": result.vad_used,
                        "segment_count": result.segment_count,
                        "is_silent": task.audio.is_silent,
                        "is_clipping": task.audio.is_clipping,
                    }
                    job.transcript_id = transcript_id
                    job.status = "completed"
                    job.completed_at = datetime.now(UTC).isoformat()
            except LocalModelNotInstalledError as exc:
                with self._lock:
                    job.status = "failed"
                    job.error_category = "model_missing"
                    job.error = str(exc)
                    job.completed_at = datetime.now(UTC).isoformat()
            except Exception as exc:
                stage = "model_load" if self._engine.active_model_id != job.model_id else "decode"
                with self._lock:
                    job.status = "failed"
                    job.error_category = f"inference_{stage}_error"
                    job.error = (
                        f"Local transcription failed during {stage} ({type(exc).__name__})."
                    )
                    job.completed_at = datetime.now(UTC).isoformat()
                logger.error(
                    "Transcription job %s failed (model=%s, lang=%s, stage=%s, error=%s)",
                    job.id,
                    job.model_id,
                    job.requested_language,
                    stage,
                    type(exc).__name__,
                )
