"""Versioned API v1 routes for VaaniFlow (Phase 1 + Phase 2 offline STT)."""

from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from pydantic import BaseModel, ConfigDict, Field

from app.audio.enhancement import enhance_audio
from app.audio.processing import (
    ALLOWED_SAMPLE_RATES,
    MAX_AUDIO_BYTES,
    MAX_DURATION_SECONDS,
    TARGET_SAMPLE_RATE,
    AudioValidationError,
    decode_and_preprocess_audio,
)
from app.core.security import require_session_token
from app.refinement.pipeline import (
    REFINEMENT_MODES,
    CorrectionRuleData,
    list_refinement_modes,
)
from app.repositories.corrections_repo import DuplicateRuleError
from app.repositories.dictionary_repo import DuplicateEntryError
from app.schemas.api import (
    AppSettingsPatch,
    AppSettingsResponse,
    ProvidersStatusResponse,
    SystemStatusResponse,
)
from app.stt.engine import LocalModelNotInstalledError
from app.stt.jobs import QueueFullError
from app.stt.live_session import LiveSessionError
from app.stt.profiles import DEFAULT_PROFILE_ID, INFERENCE_PROFILES, get_inference_profile

router = APIRouter(
    prefix="/api/v1",
    dependencies=[Depends(require_session_token)],
    tags=["v1"],
)


class ModelIdRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    model_id: str = Field(min_length=2, max_length=32)


class TranscriptCreateRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    original_text: str = Field(min_length=1, max_length=50_000)
    edited_text: str | None = Field(default=None, max_length=50_000)
    detected_language: str | None = Field(default=None, max_length=16)
    requested_language: str | None = Field(default=None, max_length=16)
    model_id: str | None = Field(default=None, max_length=32)
    audio_duration_ms: float | None = Field(default=None, ge=0)
    processing_duration_ms: float | None = Field(default=None, ge=0)


class TranscriptUpdateRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    edited_text: str = Field(min_length=0, max_length=50_000)


class DictionaryCreateRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    original_word: str = Field(min_length=1, max_length=120)
    preferred_spelling: str = Field(min_length=1, max_length=120)
    language: str = Field(default="hi-en", min_length=2, max_length=16)
    category: str = Field(default="general", min_length=1, max_length=40)
    enabled: bool = True
    notes: str | None = Field(default=None, max_length=300)


class DictionaryUpdateRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    original_word: str | None = Field(default=None, min_length=1, max_length=120)
    preferred_spelling: str | None = Field(default=None, min_length=1, max_length=120)
    language: str | None = Field(default=None, min_length=2, max_length=16)
    category: str | None = Field(default=None, min_length=1, max_length=40)
    enabled: bool | None = None
    notes: str | None = Field(default=None, max_length=300)


class DictionaryImportRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    entries: list[dict[str, Any]] = Field(max_length=500)


class CorrectionCreateRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    wrong_phrase: str = Field(min_length=1, max_length=160)
    preferred_text: str = Field(min_length=1, max_length=160)
    language: str = Field(default="hi-en", min_length=2, max_length=16)
    case_sensitive: bool = False
    priority: int = Field(default=100, ge=1, le=1000)
    enabled: bool = True


class CorrectionUpdateRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    wrong_phrase: str | None = Field(default=None, min_length=1, max_length=160)
    preferred_text: str | None = Field(default=None, min_length=1, max_length=160)
    language: str | None = Field(default=None, min_length=2, max_length=16)
    case_sensitive: bool | None = None
    priority: int | None = Field(default=None, ge=1, le=1000)
    enabled: bool | None = None


class RefinementPreviewRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    text: str = Field(max_length=50_000)
    mode: str = Field(default="clean", min_length=2, max_length=32)
    language: str = Field(default="hi-en", min_length=2, max_length=16)


class AppModeMappingRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    writing_mode: str = Field(min_length=2, max_length=32)


# ---------------------------------------------------------------------------
# Phase 1 System, Settings & Providers
# ---------------------------------------------------------------------------


@router.get("/system/status", response_model=SystemStatusResponse)
async def get_system_status(request: Request) -> SystemStatusResponse:
    return request.app.state.system_service.get_status()


@router.get("/settings", response_model=AppSettingsResponse)
async def get_settings(request: Request) -> AppSettingsResponse:
    return request.app.state.settings_service.get_settings()


@router.patch("/settings", response_model=AppSettingsResponse)
async def update_settings(payload: AppSettingsPatch, request: Request) -> AppSettingsResponse:
    try:
        return request.app.state.settings_service.update_settings(payload)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=str(exc),
        ) from exc


@router.get("/providers/status", response_model=ProvidersStatusResponse)
async def get_providers_status(request: Request) -> ProvidersStatusResponse:
    return request.app.state.system_service.get_providers_status()


# ---------------------------------------------------------------------------
# Phase 2 Audio Capabilities & Offline STT Engine State
# ---------------------------------------------------------------------------


@router.get("/audio/capabilities")
async def get_audio_capabilities(request: Request) -> dict[str, Any]:
    engine = request.app.state.stt_engine
    jobs = request.app.state.job_manager
    models = request.app.state.model_manager
    return {
        "supported_formats": ["audio/wav", "audio/pcm"],
        "target_sample_rate": TARGET_SAMPLE_RATE,
        "allowed_sample_rates": list(ALLOWED_SAMPLE_RATES),
        "max_audio_bytes": MAX_AUDIO_BYTES,
        "max_duration_seconds": MAX_DURATION_SECONDS,
        "offline_only": True,
        "runtime_available": engine.is_runtime_available(),
        "engine": engine.get_state(),
        "worker": jobs.get_stats(),
        "free_disk_mb": models.get_free_disk_mb(),
    }


# ---------------------------------------------------------------------------
# Phase 2 Local Model Management
# ---------------------------------------------------------------------------


@router.get("/stt/models")
async def list_models(request: Request) -> dict[str, Any]:
    models = request.app.state.model_manager
    engine = request.app.state.stt_engine
    return {
        "models_dir": str(models.models_dir),
        "free_disk_mb": models.get_free_disk_mb(),
        "active_model_id": engine.active_model_id,
        "engine": engine.get_state(),
        "models": models.list_catalogue(engine.active_model_id),
    }


@router.get("/stt/models/installed")
async def list_installed_models(request: Request) -> dict[str, Any]:
    models = request.app.state.model_manager
    engine = request.app.state.stt_engine
    return {
        "active_model_id": engine.active_model_id,
        "models": models.list_installed(engine.active_model_id),
    }


@router.post("/stt/models/download", status_code=status.HTTP_202_ACCEPTED)
async def download_model(payload: ModelIdRequest, request: Request) -> dict[str, Any]:
    models = request.app.state.model_manager
    try:
        job = models.start_download(payload.model_id)
        return job.to_dict()
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=str(exc),
        ) from exc


@router.get("/stt/models/downloads/{download_id}")
async def get_download_status(download_id: str, request: Request) -> dict[str, Any]:
    job = request.app.state.model_manager.get_download(download_id)
    if not job:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Download job not found.")
    return job.to_dict()


@router.post("/stt/models/downloads/{download_id}/cancel")
async def cancel_download(download_id: str, request: Request) -> dict[str, Any]:
    job = request.app.state.model_manager.cancel_download(download_id)
    if not job:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Download job not found.")
    return job.to_dict()


@router.post("/stt/models/load")
def load_model(payload: ModelIdRequest, request: Request) -> dict[str, Any]:
    engine = request.app.state.stt_engine
    try:
        return engine.load_model(payload.model_id)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=str(exc),
        ) from exc
    except LocalModelNotInstalledError as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=str(exc),
        ) from exc


@router.post("/stt/models/unload")
async def unload_model(request: Request) -> dict[str, Any]:
    return request.app.state.stt_engine.unload_model()


@router.delete("/stt/models/{model_id}")
async def delete_model(model_id: str, request: Request) -> dict[str, Any]:
    models = request.app.state.model_manager
    engine = request.app.state.stt_engine
    try:
        models.get_spec(model_id)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=str(exc),
        ) from exc

    if engine.active_model_id == model_id:
        engine.unload_model()

    deleted = models.delete_model(model_id)
    if not deleted:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Model is not installed.")
    return {"deleted": True, "model_id": model_id}


# ---------------------------------------------------------------------------
# Phase 2 Offline Transcription Jobs (Binary WAV / PCM16 upload)
# ---------------------------------------------------------------------------


@router.post("/stt/transcribe", status_code=status.HTTP_202_ACCEPTED)
async def transcribe_audio(
    request: Request,
    model_id: str = Query(default="base", min_length=2, max_length=32),
    language: str = Query(default="hi-en", min_length=2, max_length=8),
    vad_filter: bool = Query(default=True),
    save_to_history: bool = Query(default=False),
    session_id: str | None = Query(default=None, max_length=64),
    profile: str = Query(default=DEFAULT_PROFILE_ID, min_length=2, max_length=32),
    refinement_mode: str = Query(default="clean", min_length=2, max_length=32),
    enhance_audio: bool = Query(default=True),
    raw_diagnostic: bool = Query(default=False),
) -> dict[str, Any]:
    models = request.app.state.model_manager
    jobs = request.app.state.job_manager
    app_settings = request.app.state.settings_service.get_settings()

    try:
        models.get_spec(model_id)
        get_inference_profile(profile)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=str(exc),
        ) from exc

    if refinement_mode not in REFINEMENT_MODES:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=f"Unknown refinement mode '{refinement_mode}'.",
        )

    raw_bytes = await request.body()
    content_type = request.headers.get("content-type")
    rate_hdr = request.headers.get("x-sample-rate")
    pcm_rate: int | None = None
    if rate_hdr:
        try:
            pcm_rate = int(rate_hdr)
        except ValueError as exc:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                detail="Invalid X-Sample-Rate header.",
            ) from exc

    try:
        processed = decode_and_preprocess_audio(
            raw_bytes,
            content_type=content_type,
            pcm_sample_rate=pcm_rate,
        )
    except AudioValidationError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=str(exc),
        ) from exc

    # Fail fast with 409 if model isn't installed (silent audio returns immediately)
    if not processed.is_silent and not models.is_installed(model_id):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Model '{model_id}' is not installed locally. Download it in Settings first.",
        )

    try:
        job = jobs.submit(
            processed,
            model_id=model_id,
            requested_language=language,
            vad_filter=vad_filter,
            save_to_history=save_to_history,
            privacy_mode=app_settings.privacy_mode,
            session_id=session_id,
            profile_id=profile,
            refinement_mode=refinement_mode,
            enhance_audio_enabled=enhance_audio,
            raw_diagnostic=raw_diagnostic,
        )
    except QueueFullError as exc:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=str(exc),
        ) from exc

    return job.to_dict()


@router.get("/stt/jobs/{job_id}")
async def get_transcription_job(job_id: str, request: Request) -> dict[str, Any]:
    job = request.app.state.job_manager.get_job(job_id)
    if not job:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Transcription job not found.",
        )
    return job.to_dict()


@router.post("/stt/jobs/{job_id}/cancel")
async def cancel_transcription_job(job_id: str, request: Request) -> dict[str, Any]:
    job = request.app.state.job_manager.cancel_job(job_id)
    if not job:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Transcription job not found.",
        )
    return job.to_dict()


# ---------------------------------------------------------------------------
# Phase 2 Local Transcript History CRUD & Search
# ---------------------------------------------------------------------------


@router.get("/transcripts")
async def list_transcripts(
    request: Request,
    search: str | None = Query(default=None, max_length=200),
    language: str | None = Query(default=None, max_length=16),
    model_id: str | None = Query(default=None, max_length=32),
    limit: int = Query(default=25, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
) -> dict[str, Any]:
    items, total = request.app.state.transcripts_repo.list_transcripts(
        search=search,
        language=language,
        model_id=model_id,
        limit=limit,
        offset=offset,
    )
    return {"items": items, "total": total, "limit": limit, "offset": offset}


@router.post("/transcripts", status_code=status.HTTP_201_CREATED)
async def create_transcript(payload: TranscriptCreateRequest, request: Request) -> dict[str, Any]:
    app_settings = request.app.state.settings_service.get_settings()
    return request.app.state.transcripts_repo.create(
        original_text=payload.original_text,
        edited_text=payload.edited_text,
        detected_language=payload.detected_language,
        requested_language=payload.requested_language,
        model_id=payload.model_id,
        audio_duration_ms=payload.audio_duration_ms,
        processing_duration_ms=payload.processing_duration_ms,
        privacy_mode=app_settings.privacy_mode,
        status="completed",
    )


@router.get("/transcripts/{transcript_id}")
async def get_transcript(transcript_id: str, request: Request) -> dict[str, Any]:
    record = request.app.state.transcripts_repo.get_by_id(transcript_id)
    if not record:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Transcript not found.")
    return record


@router.patch("/transcripts/{transcript_id}")
async def update_transcript(
    transcript_id: str,
    payload: TranscriptUpdateRequest,
    request: Request,
) -> dict[str, Any]:
    updated = request.app.state.transcripts_repo.update_edited_text(
        transcript_id,
        payload.edited_text,
    )
    if not updated:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Transcript not found.")
    return updated


@router.delete("/transcripts/{transcript_id}")
async def delete_transcript(transcript_id: str, request: Request) -> dict[str, Any]:
    deleted = request.app.state.transcripts_repo.delete(transcript_id)
    if not deleted:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Transcript not found.")
    return {"deleted": True, "id": transcript_id}


@router.delete("/transcripts")
async def clear_transcripts(request: Request) -> dict[str, Any]:
    removed = request.app.state.transcripts_repo.clear_all()
    return {"cleared": True, "removed_count": removed}


# ---------------------------------------------------------------------------
# Phase 4 Inference Profiles & Local Refinement Pipeline
# ---------------------------------------------------------------------------


@router.get("/stt/profiles")
async def list_inference_profiles() -> dict[str, Any]:
    return {
        "default_profile_id": DEFAULT_PROFILE_ID,
        "profiles": [p.to_dict() for p in INFERENCE_PROFILES.values()],
    }


@router.get("/refinement/modes")
async def get_refinement_modes() -> dict[str, Any]:
    return {"modes": list_refinement_modes()}


@router.post("/refinement/preview")
async def preview_refinement(
    payload: RefinementPreviewRequest,
    request: Request,
) -> dict[str, Any]:
    if payload.mode not in REFINEMENT_MODES:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=f"Unknown refinement mode '{payload.mode}'.",
        )
    dict_repo = request.app.state.dictionary_repo
    corr_repo = request.app.state.corrections_repo
    pipeline = request.app.state.refinement_pipeline

    rules: list[CorrectionRuleData] = []
    for entry in dict_repo.list_entries(enabled_only=True):
        if entry["language"] in (payload.language, "all", "auto", "hi-en"):
            rules.append(
                CorrectionRuleData(
                    wrong_phrase=str(entry["original_word"]),
                    preferred_text=str(entry["preferred_spelling"]),
                    case_sensitive=False,
                    priority=50,
                )
            )
    for rule in corr_repo.list_rules(enabled_only=True):
        if rule["language"] in (payload.language, "all", "auto", "hi-en"):
            rules.append(
                CorrectionRuleData(
                    wrong_phrase=str(rule["wrong_phrase"]),
                    preferred_text=str(rule["preferred_text"]),
                    case_sensitive=bool(rule["case_sensitive"]),
                    priority=int(rule["priority"]),
                )
            )

    result = pipeline.run(
        raw_text=payload.text,
        normalized_text=payload.text,
        mode=payload.mode,
        correction_rules=rules,
    )
    return {
        "raw_text": result.raw_text,
        "normalized_text": result.normalized_text,
        "refined_text": result.refined_text,
        "final_text": result.final_text,
        "mode": result.mode,
        "applied_rules": result.applied_rules,
        "refinement_skipped": result.refinement_skipped,
        "provider": result.provider,
    }


# ---------------------------------------------------------------------------
# Phase 4 Personal Dictionary CRUD & Import/Export
# ---------------------------------------------------------------------------


@router.get("/dictionary")
async def list_dictionary(
    request: Request,
    search: str | None = Query(default=None, max_length=200),
    language: str | None = Query(default=None, max_length=16),
    category: str | None = Query(default=None, max_length=40),
) -> dict[str, Any]:
    items = request.app.state.dictionary_repo.list_entries(
        search=search,
        language=language,
        category=category,
    )
    return {"items": items, "total": len(items)}


@router.get("/dictionary/export")
async def export_dictionary(request: Request) -> dict[str, Any]:
    entries = request.app.state.dictionary_repo.export_entries()
    return {"version": 1, "entries": entries, "count": len(entries)}


@router.post("/dictionary/import")
async def import_dictionary(
    payload: DictionaryImportRequest,
    request: Request,
) -> dict[str, Any]:
    return request.app.state.dictionary_repo.import_entries(payload.entries)


@router.post("/dictionary", status_code=status.HTTP_201_CREATED)
async def create_dictionary_entry(
    payload: DictionaryCreateRequest,
    request: Request,
) -> dict[str, Any]:
    try:
        return request.app.state.dictionary_repo.create(
            original_word=payload.original_word,
            preferred_spelling=payload.preferred_spelling,
            language=payload.language,
            category=payload.category,
            enabled=payload.enabled,
            notes=payload.notes,
        )
    except DuplicateEntryError as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=str(exc),
        ) from exc


@router.patch("/dictionary/{entry_id}")
async def update_dictionary_entry(
    entry_id: str,
    payload: DictionaryUpdateRequest,
    request: Request,
) -> dict[str, Any]:
    try:
        updated = request.app.state.dictionary_repo.update(
            entry_id,
            original_word=payload.original_word,
            preferred_spelling=payload.preferred_spelling,
            language=payload.language,
            category=payload.category,
            enabled=payload.enabled,
            notes=payload.notes,
        )
    except DuplicateEntryError as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=str(exc),
        ) from exc
    if not updated:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Dictionary entry not found.",
        )
    return updated


@router.delete("/dictionary/{entry_id}")
async def delete_dictionary_entry(entry_id: str, request: Request) -> dict[str, Any]:
    deleted = request.app.state.dictionary_repo.delete(entry_id)
    if not deleted:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Dictionary entry not found.",
        )
    return {"deleted": True, "id": entry_id}


# ---------------------------------------------------------------------------
# Phase 4 Correction Rules & App Writing-Mode Mappings
# ---------------------------------------------------------------------------


@router.get("/corrections")
async def list_corrections(
    request: Request,
    language: str | None = Query(default=None, max_length=16),
) -> dict[str, Any]:
    items = request.app.state.corrections_repo.list_rules(language=language)
    return {"items": items, "total": len(items)}


@router.post("/corrections", status_code=status.HTTP_201_CREATED)
async def create_correction(
    payload: CorrectionCreateRequest,
    request: Request,
) -> dict[str, Any]:
    try:
        return request.app.state.corrections_repo.create_rule(
            wrong_phrase=payload.wrong_phrase,
            preferred_text=payload.preferred_text,
            language=payload.language,
            case_sensitive=payload.case_sensitive,
            priority=payload.priority,
            enabled=payload.enabled,
        )
    except DuplicateRuleError as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=str(exc),
        ) from exc


@router.patch("/corrections/{rule_id}")
async def update_correction(
    rule_id: str,
    payload: CorrectionUpdateRequest,
    request: Request,
) -> dict[str, Any]:
    try:
        updated = request.app.state.corrections_repo.update_rule(
            rule_id,
            wrong_phrase=payload.wrong_phrase,
            preferred_text=payload.preferred_text,
            language=payload.language,
            case_sensitive=payload.case_sensitive,
            priority=payload.priority,
            enabled=payload.enabled,
        )
    except DuplicateRuleError as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=str(exc),
        ) from exc
    if not updated:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Correction rule not found.",
        )
    return updated


@router.delete("/corrections/{rule_id}")
async def delete_correction(rule_id: str, request: Request) -> dict[str, Any]:
    deleted = request.app.state.corrections_repo.delete_rule(rule_id)
    if not deleted:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Correction rule not found.",
        )
    return {"deleted": True, "id": rule_id}


@router.get("/app-modes")
async def list_app_modes(request: Request) -> dict[str, Any]:
    items = request.app.state.corrections_repo.list_app_modes()
    return {"items": items, "total": len(items)}


@router.put("/app-modes/{app_name}")
async def set_app_mode(
    app_name: str,
    payload: AppModeMappingRequest,
    request: Request,
) -> dict[str, Any]:
    if payload.writing_mode not in REFINEMENT_MODES:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=f"Unknown writing mode '{payload.writing_mode}'.",
        )
    return request.app.state.corrections_repo.set_app_mode(app_name, payload.writing_mode)


@router.delete("/app-modes/{app_name}")
async def delete_app_mode(app_name: str, request: Request) -> dict[str, Any]:
    deleted = request.app.state.corrections_repo.delete_app_mode(app_name)
    if not deleted:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="App mode mapping not found.",
        )
    return {"deleted": True, "app_name": app_name.strip().lower()}


# ---------------------------------------------------------------------------
# Phase 7.4 Offline Live Typing Sessions (pseudo-streaming + overlap reconcile)
# ---------------------------------------------------------------------------


class LiveSessionCreateRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    model_id: str = Field(default="small", min_length=2, max_length=32)
    language: str = Field(default="hi-en", min_length=2, max_length=16)
    profile_id: str = Field(default=DEFAULT_PROFILE_ID, min_length=2, max_length=24)


def _require_live_typing_enabled(request: Request) -> None:
    if not getattr(request.app.state.config, "live_typing_enabled", False):
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Live Typing Mode is disabled in this release. Use Accuracy Mode.",
        )


@router.post(
    "/live/sessions",
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(_require_live_typing_enabled)],
)
async def create_live_session(
    payload: LiveSessionCreateRequest,
    request: Request,
) -> dict[str, Any]:
    manager = request.app.state.live_session_manager
    session = manager.create_session(
        model_id=payload.model_id,
        language=payload.language,
        profile_id=payload.profile_id,
    )
    return session.to_dict()


@router.get(
    "/live/sessions/{session_id}",
    dependencies=[Depends(_require_live_typing_enabled)],
)
async def get_live_session(session_id: str, request: Request) -> dict[str, Any]:
    session = request.app.state.live_session_manager.get_session(session_id)
    if session is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Live session not found.",
        )
    return session.to_dict()


@router.post(
    "/live/sessions/{session_id}/segments",
    dependencies=[Depends(_require_live_typing_enabled)],
)
async def submit_live_segment(
    session_id: str,
    request: Request,
    seq: int = Query(..., ge=0),
    sample_offset: int = Query(default=0, ge=0),
    is_final: bool = Query(default=False),
    vad_filter: bool = Query(default=True),
) -> dict[str, Any]:
    manager = request.app.state.live_session_manager
    session = manager.get_session(session_id)
    if session is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Live session not found.",
        )
    if session.status in ("cancelled", "completed"):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Live session is already {session.status}.",
        )

    raw_bytes = await request.body()
    if len(raw_bytes) == 0:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Audio segment payload is empty.",
        )
    if len(raw_bytes) > MAX_AUDIO_BYTES:
        raise HTTPException(
            status_code=status.HTTP_413_CONTENT_TOO_LARGE,
            detail=f"Audio segment exceeds maximum size ({MAX_AUDIO_BYTES} bytes).",
        )

    try:
        processed = decode_and_preprocess_audio(raw_bytes)
    except AudioValidationError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=str(exc),
        ) from exc

    # Apply conservative DC-offset removal + bounded normalization (same as Accuracy Mode)
    # so quiet unboosted laptop mic speech doesn't trigger Whisper hallucinations.
    enhanced_audio = processed
    if not processed.is_silent:
        enhanced_audio, _ = enhance_audio(processed)

    engine = request.app.state.stt_engine
    try:
        result = engine.transcribe(
            enhanced_audio,
            model_id=session.model_id,
            language=session.language,
            vad_filter=vad_filter,
            profile=get_inference_profile(session.profile_id),
        )
    except LocalModelNotInstalledError as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=str(exc),
        ) from exc

    # Withhold obvious unexpected-script hallucinations (e.g., Arabic/Urdu in en/hi-en mode)
    # from progressive external insertion instead of typing garbage into the user's app.
    withheld = bool(result.unexpected_script)
    candidate_text = "" if withheld else result.text

    try:
        delta, updated = manager.commit_segment(
            session_id,
            seq=seq,
            sample_offset=sample_offset,
            segment_text=candidate_text,
            is_final=is_final,
        )
    except LiveSessionError as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=str(exc),
        ) from exc

    return {
        "session_id": updated.id,
        "seq": seq,
        "delta_text": delta,
        "committed_text": updated.committed_text,
        "status": updated.status,
        "processing_duration_ms": result.processing_duration_ms,
        "real_time_factor": result.real_time_factor,
        "unexpected_script": result.unexpected_script,
        "withheld_from_insertion": withheld,
    }


@router.post(
    "/live/sessions/{session_id}/finalize",
    dependencies=[Depends(_require_live_typing_enabled)],
)
async def finalize_live_session(session_id: str, request: Request) -> dict[str, Any]:
    try:
        session = request.app.state.live_session_manager.finalize_session(session_id)
    except LiveSessionError as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=str(exc),
        ) from exc
    return session.to_dict()


@router.post(
    "/live/sessions/{session_id}/cancel",
    dependencies=[Depends(_require_live_typing_enabled)],
)
async def cancel_live_session(session_id: str, request: Request) -> dict[str, Any]:
    try:
        session = request.app.state.live_session_manager.cancel_session(session_id)
    except LiveSessionError as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=str(exc),
        ) from exc
    return session.to_dict()
