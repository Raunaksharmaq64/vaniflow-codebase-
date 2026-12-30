"""Local Faster Whisper model catalogue, verification, download, and lifecycle manager.

All models are stored exclusively inside the app-managed directory
(%LOCALAPPDATA%\\VaaniFlow\\models\\<model_id> on Windows) — never inside the repo.
Path traversal and arbitrary deletions are strictly blocked via allowlisted model IDs.
"""

from __future__ import annotations

import contextlib
import logging
import shutil
import threading
import uuid
from dataclasses import dataclass
from datetime import UTC, datetime
from pathlib import Path
from typing import Any, Literal

from app.core.paths import normalize_local_path

logger = logging.getLogger("vaaniflow.models")

DownloadState = Literal["queued", "downloading", "verifying", "completed", "cancelled", "failed"]

REQUIRED_MODEL_FILES = ("config.json", "model.bin")


@dataclass(frozen=True)
class ModelSpec:
    id: str
    display_name: str
    repo_id: str
    revision: str
    approx_size_mb: int
    min_ram_gb: float
    multilingual: bool
    recommended: bool
    description: str


# Curated multilingual CTranslate2 INT8 models ONLY (no English-only, no Medium/Large).
MODEL_CATALOGUE: dict[str, ModelSpec] = {
    "tiny": ModelSpec(
        id="tiny",
        display_name="Whisper Tiny (Multilingual INT8)",
        repo_id="Systran/faster-whisper-tiny",
        revision="main",
        approx_size_mb=75,
        min_ram_gb=2.0,
        multilingual=True,
        recommended=False,
        description="Fastest footprint for 8 GB laptops; lower accuracy on Hinglish.",
    ),
    "base": ModelSpec(
        id="base",
        display_name="Whisper Base (Multilingual INT8)",
        repo_id="Systran/faster-whisper-base",
        revision="main",
        approx_size_mb=145,
        min_ram_gb=3.0,
        multilingual=True,
        recommended=True,
        description="Recommended balance of speed, memory, and Hindi/English accuracy.",
    ),
    "small": ModelSpec(
        id="small",
        display_name="Whisper Small (Multilingual INT8)",
        repo_id="Systran/faster-whisper-small",
        revision="main",
        approx_size_mb=465,
        min_ram_gb=5.5,
        multilingual=True,
        recommended=False,
        description="Higher accuracy for Hinglish/Hindi; slower on CPU-only laptops.",
    ),
    "hinglish-swift": ModelSpec(
        id="hinglish-swift",
        display_name="Hinglish Swift (Oriserve CT2 INT8)",
        repo_id="Oriserve/Whisper-Hindi2Hinglish-Swift",
        revision="main",
        approx_size_mb=78,
        min_ram_gb=2.0,
        multilingual=True,
        recommended=False,
        description="Native Roman Hinglish fine-tune (Apache-2.0, locally converted INT8).",
    ),
}


@dataclass
class DownloadJob:
    id: str
    model_id: str
    status: DownloadState
    message: str
    created_at: str
    completed_at: str | None = None
    error: str | None = None
    cancel_requested: bool = False

    def to_dict(self) -> dict[str, Any]:
        return {
            "id": self.id,
            "model_id": self.model_id,
            "status": self.status,
            "message": self.message,
            "created_at": self.created_at,
            "completed_at": self.completed_at,
            "error": self.error,
        }


class ModelManager:
    """Manages local multilingual Faster Whisper models safely and offline-first.

    Checks the writable user models directory first, then an optional read-only
    bundled models directory (used by Complete Offline Edition installers).
    """

    def __init__(self, models_dir: Path, bundled_models_dir: Path | None = None) -> None:
        self._models_dir = normalize_local_path(models_dir)
        self._models_dir.mkdir(parents=True, exist_ok=True)
        normalized_bundled = (
            normalize_local_path(bundled_models_dir) if bundled_models_dir is not None else None
        )
        self._bundled_models_dir: Path | None = (
            normalized_bundled
            if normalized_bundled is not None and normalized_bundled.is_dir()
            else None
        )
        self._downloads: dict[str, DownloadJob] = {}
        self._lock = threading.Lock()

    @property
    def models_dir(self) -> Path:
        return self._models_dir

    @property
    def bundled_models_dir(self) -> Path | None:
        return self._bundled_models_dir

    def get_spec(self, model_id: str) -> ModelSpec:
        if model_id not in MODEL_CATALOGUE:
            raise ValueError(
                f"Unknown model id '{model_id}'. Allowed: {', '.join(MODEL_CATALOGUE.keys())}."
            )
        return MODEL_CATALOGUE[model_id]

    def _is_complete_dir(self, model_dir: Path) -> bool:
        if not model_dir.is_dir():
            return False
        return all(
            (model_dir / name).is_file() and (model_dir / name).stat().st_size > 0
            for name in REQUIRED_MODEL_FILES
        )

    def _writable_model_path(self, model_id: str) -> Path:
        spec = self.get_spec(model_id)
        candidate = (self._models_dir / spec.id).resolve()
        if candidate.parent != self._models_dir:
            raise ValueError("Resolved model path escaped managed models directory.")
        return candidate

    def _bundled_model_path(self, model_id: str) -> Path | None:
        if self._bundled_models_dir is None:
            return None
        spec = self.get_spec(model_id)
        candidate = (self._bundled_models_dir / spec.id).resolve()
        if candidate.parent != self._bundled_models_dir:
            raise ValueError("Resolved bundled model path escaped bundled models directory.")
        return candidate

    def get_model_path(self, model_id: str) -> Path:
        writable = self._writable_model_path(model_id)
        if self._is_complete_dir(writable):
            return writable
        bundled = self._bundled_model_path(model_id)
        if bundled is not None and self._is_complete_dir(bundled):
            return bundled
        return writable

    def is_installed(self, model_id: str) -> bool:
        try:
            model_dir = self.get_model_path(model_id)
        except ValueError:
            return False
        return self._is_complete_dir(model_dir)

    def get_dir_size_bytes(self, model_id: str) -> int:
        model_dir = self.get_model_path(model_id)
        if not model_dir.is_dir():
            return 0
        total = 0
        for p in model_dir.rglob("*"):
            if p.is_file():
                with contextlib.suppress(OSError):
                    total += p.stat().st_size
        return total

    def get_free_disk_mb(self) -> int:
        usage = shutil.disk_usage(self._models_dir)
        return int(usage.free // (1024 * 1024))

    def list_catalogue(self, active_model_id: str | None = None) -> list[dict[str, Any]]:
        items: list[dict[str, Any]] = []
        for spec in MODEL_CATALOGUE.values():
            installed = self.is_installed(spec.id)
            size_bytes = self.get_dir_size_bytes(spec.id) if installed else 0
            items.append(
                {
                    "id": spec.id,
                    "display_name": spec.display_name,
                    "repo_id": spec.repo_id,
                    "revision": spec.revision,
                    "approx_size_mb": spec.approx_size_mb,
                    "min_ram_gb": spec.min_ram_gb,
                    "multilingual": spec.multilingual,
                    "recommended": spec.recommended,
                    "description": spec.description,
                    "installed": installed,
                    "active": active_model_id == spec.id,
                    "installed_size_mb": round(size_bytes / (1024 * 1024), 1),
                    "local_path": str(self.get_model_path(spec.id)) if installed else None,
                }
            )
        return items

    def list_installed(self, active_model_id: str | None = None) -> list[dict[str, Any]]:
        return [m for m in self.list_catalogue(active_model_id) if m["installed"]]

    def start_download(self, model_id: str) -> DownloadJob:
        spec = self.get_spec(model_id)
        if self.is_installed(spec.id):
            job = DownloadJob(
                id=f"dl-{uuid.uuid4().hex[:12]}",
                model_id=spec.id,
                status="completed",
                message="Model already installed locally.",
                created_at=datetime.now(UTC).isoformat(),
                completed_at=datetime.now(UTC).isoformat(),
            )
            with self._lock:
                self._downloads[job.id] = job
            return job

        free_mb = self.get_free_disk_mb()
        needed_mb = int(spec.approx_size_mb * 1.5)
        if free_mb < needed_mb:
            raise ValueError(
                f"Insufficient disk space ({free_mb} MB free, need at least {needed_mb} MB)."
            )

        with self._lock:
            for existing in self._downloads.values():
                if existing.model_id == spec.id and existing.status in (
                    "queued",
                    "downloading",
                    "verifying",
                ):
                    return existing

            job = DownloadJob(
                id=f"dl-{uuid.uuid4().hex[:12]}",
                model_id=spec.id,
                status="queued",
                message=f"Queued download for {spec.display_name}.",
                created_at=datetime.now(UTC).isoformat(),
            )
            self._downloads[job.id] = job

        thread = threading.Thread(
            target=self._run_download,
            args=(job, spec),
            name=f"vf-model-dl-{spec.id}",
            daemon=True,
        )
        thread.start()
        return job

    def _run_download(self, job: DownloadJob, spec: ModelSpec) -> None:
        target_dir = self.get_model_path(spec.id)
        try:
            with self._lock:
                if job.cancel_requested:
                    job.status = "cancelled"
                    job.message = "Download cancelled."
                    job.completed_at = datetime.now(UTC).isoformat()
                    return
                job.status = "downloading"
                job.message = f"Downloading {spec.display_name} (~{spec.approx_size_mb} MB)…"

            try:
                from huggingface_hub import snapshot_download
            except ImportError as exc:
                raise RuntimeError(
                    "Model download requires faster-whisper / huggingface_hub installed."
                ) from exc

            target_dir.mkdir(parents=True, exist_ok=True)
            snapshot_download(
                repo_id=spec.repo_id,
                revision=spec.revision,
                local_dir=str(target_dir),
                allow_patterns=["*.json", "*.bin", "*.txt"],
            )

            with self._lock:
                if job.cancel_requested:
                    job.status = "cancelled"
                    job.message = "Download cancelled."
                    job.completed_at = datetime.now(UTC).isoformat()
                    return
                job.status = "verifying"
                job.message = "Verifying model files…"

            if not self.is_installed(spec.id):
                raise RuntimeError("Downloaded model is incomplete or missing required files.")

            with self._lock:
                job.status = "completed"
                job.message = f"{spec.display_name} ready for offline transcription."
                job.completed_at = datetime.now(UTC).isoformat()
            logger.info("Model %s downloaded and verified.", spec.id)
        except Exception as exc:
            with self._lock:
                job.status = "cancelled" if job.cancel_requested else "failed"
                job.error = str(exc)
                job.message = "Download failed. Verify network access and retry."
                job.completed_at = datetime.now(UTC).isoformat()
            logger.error("Model download failed for %s: %s", spec.id, type(exc).__name__)

    def get_download(self, download_id: str) -> DownloadJob | None:
        with self._lock:
            return self._downloads.get(download_id)

    def cancel_download(self, download_id: str) -> DownloadJob | None:
        with self._lock:
            job = self._downloads.get(download_id)
            if not job:
                return None
            if job.status in ("queued", "downloading", "verifying"):
                job.cancel_requested = True
                job.message = "Cancellation requested…"
            return job

    def delete_model(self, model_id: str) -> bool:
        # Never delete read-only bundled installation assets; only user-managed downloads.
        target_dir = self._writable_model_path(model_id)
        if not target_dir.exists():
            return False
        shutil.rmtree(target_dir)
        logger.info("Deleted local model %s", model_id)
        return True
