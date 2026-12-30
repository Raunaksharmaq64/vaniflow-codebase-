"""Phase 6.1 regression tests: job eviction boundaries and portable storage paths."""

from __future__ import annotations

import time
from pathlib import Path

from app.audio.processing import ProcessedAudio
from app.core.paths import (
    get_database_path,
    get_models_dir,
    get_session_token_path,
    resolve_data_dir,
)
from app.database.connection import Database
from app.database.migrations import run_migrations
from app.repositories.transcripts_repo import TranscriptsRepository
from app.stt.engine import FasterWhisperEngine
from app.stt.jobs import TranscriptionJobManager
from app.stt.models import ModelManager


def test_job_pruning_keeps_active_and_caps_terminal_jobs(tmp_path: Path) -> None:
    db = Database(tmp_path / "jobs.db")
    run_migrations(db)
    repo = TranscriptsRepository(db)
    mgr = ModelManager(tmp_path / "models")
    eng = FasterWhisperEngine(mgr, cpu_threads=2, compute_type="int8")
    jm = TranscriptionJobManager(eng, repo, max_queue_size=4, max_tracked_jobs=12)

    silent = ProcessedAudio(
        samples=[0.0] * 1600,
        sample_rate=16000,
        duration_seconds=0.1,
        original_sample_rate=16000,
        original_channels=1,
        rms=0.0,
        peak=0.0,
        is_silent=True,
        is_clipping=False,
        source_format="wav",
    )
    last_id = ""
    for _ in range(25):
        job = jm.submit(silent, model_id="base", requested_language="en")
        last_id = job.id
        for _ in range(50):
            cur = jm.get_job(job.id)
            if cur and cur.status == "completed":
                break
            time.sleep(0.01)

    stats = jm.get_stats()
    assert stats["total_jobs_tracked"] <= 12
    latest = jm.get_job(last_id)
    assert latest is not None
    assert latest.status == "completed"
    jm.shutdown()


def test_portable_storage_paths_support_spaces_and_unicode(tmp_path: Path) -> None:
    custom = tmp_path / "VaaniFlow User डेटा" / "sub folder"
    resolved = resolve_data_dir(custom)
    assert resolved.is_dir()
    assert get_database_path(resolved).parent == resolved
    assert get_session_token_path(resolved).parent == resolved
    assert get_models_dir(resolved).is_dir()
