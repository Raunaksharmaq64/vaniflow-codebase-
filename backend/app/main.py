"""FastAPI application entrypoint and factory for VaaniFlow."""

from __future__ import annotations

import logging
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.encoders import jsonable_encoder
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

from app import __version__
from app.api.v1 import router as v1_router
from app.core.config import Settings, get_config
from app.core.logging import configure_logging
from app.core.paths import get_database_path, get_models_dir, resolve_data_dir
from app.core.security import load_or_create_session_token
from app.database.connection import Database
from app.database.migrations import run_migrations
from app.providers.registry import build_default_provider_registry
from app.refinement.pipeline import RefinementPipeline
from app.repositories.corrections_repo import CorrectionsRepository
from app.repositories.dictionary_repo import DictionaryRepository
from app.repositories.settings_repo import SettingsRepository
from app.repositories.transcripts_repo import TranscriptsRepository
from app.schemas.api import ErrorDetail, ErrorResponse, HealthResponse
from app.services.system_service import SettingsService, SystemService
from app.stt.engine import FasterWhisperEngine
from app.stt.jobs import TranscriptionJobManager
from app.stt.live_session import LiveSessionManager
from app.stt.models import ModelManager

logger = logging.getLogger("vaaniflow.main")


def create_app(config: Settings | None = None) -> FastAPI:
    """Create and configure a FastAPI instance (used by Uvicorn and tests)."""
    cfg = config or get_config()
    configure_logging(cfg.log_level)

    @asynccontextmanager
    async def lifespan(app: FastAPI) -> AsyncIterator[None]:
        data_dir = resolve_data_dir(cfg.data_dir)
        db = Database(get_database_path(data_dir))
        applied = run_migrations(db)
        session_token = load_or_create_session_token(data_dir, cfg.session_token)

        settings_repo = SettingsRepository(db)
        settings_service = SettingsService(settings_repo)
        transcripts_repo = TranscriptsRepository(db)
        dictionary_repo = DictionaryRepository(db)
        corrections_repo = CorrectionsRepository(db)
        refinement_pipeline = RefinementPipeline()
        models_dir = get_models_dir(data_dir)
        model_manager = ModelManager(models_dir, bundled_models_dir=cfg.bundled_models_dir)
        stt_engine = FasterWhisperEngine(model_manager)
        job_manager = TranscriptionJobManager(
            stt_engine,
            transcripts_repo,
            dictionary_repo=dictionary_repo,
            corrections_repo=corrections_repo,
            refinement_pipeline=refinement_pipeline,
        )

        providers = build_default_provider_registry()
        system_service = SystemService(
            cfg,
            db,
            settings_service,
            providers,
            stt_engine=stt_engine,
            model_manager=model_manager,
        )

        app.state.config = cfg
        app.state.data_dir = data_dir
        app.state.database = db
        app.state.session_token = session_token
        app.state.settings_service = settings_service
        app.state.transcripts_repo = transcripts_repo
        app.state.dictionary_repo = dictionary_repo
        app.state.corrections_repo = corrections_repo
        app.state.refinement_pipeline = refinement_pipeline
        app.state.model_manager = model_manager
        app.state.stt_engine = stt_engine
        app.state.job_manager = job_manager
        app.state.live_session_manager = LiveSessionManager()
        app.state.system_service = system_service

        logger.info(
            "VaaniFlow backend started (version=%s, host=%s, port=%s, migrations_applied=%s)",
            __version__,
            cfg.host,
            cfg.port,
            len(applied),
        )
        yield
        logger.info("VaaniFlow backend shutting down gracefully.")
        job_manager.shutdown()
        stt_engine.unload_model()

    app = FastAPI(
        title="VaaniFlow Local API",
        version=__version__,
        docs_url="/docs" if cfg.env == "development" else None,
        redoc_url=None,
        lifespan=lifespan,
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=cfg.cors_origin_list,
        allow_credentials=False,
        allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=["Content-Type", "X-VaaniFlow-Token", "X-Sample-Rate"],
    )

    @app.exception_handler(StarletteHTTPException)
    async def http_exception_handler(_: Request, exc: StarletteHTTPException) -> JSONResponse:
        code_map = {
            401: "unauthorized",
            403: "forbidden",
            404: "not_found",
            405: "method_not_allowed",
            422: "validation_error",
        }
        payload = ErrorResponse(
            error=ErrorDetail(
                code=code_map.get(exc.status_code, "http_error"),
                message=str(exc.detail),
                details=None,
            )
        )
        return JSONResponse(status_code=exc.status_code, content=payload.model_dump())

    @app.exception_handler(RequestValidationError)
    async def validation_exception_handler(_: Request, exc: RequestValidationError) -> JSONResponse:
        payload = ErrorResponse(
            error=ErrorDetail(
                code="validation_error",
                message="Request validation failed.",
                details=jsonable_encoder(exc.errors()),
            )
        )
        return JSONResponse(status_code=422, content=payload.model_dump())

    @app.exception_handler(Exception)
    async def unhandled_exception_handler(_: Request, exc: Exception) -> JSONResponse:
        logger.error("Unhandled backend exception: %s", type(exc).__name__)
        payload = ErrorResponse(
            error=ErrorDetail(
                code="internal_error",
                message="An unexpected internal error occurred.",
                details=None,
            )
        )
        return JSONResponse(status_code=500, content=payload.model_dump())

    @app.get("/health", response_model=HealthResponse, tags=["health"])
    async def health() -> HealthResponse:
        return HealthResponse(version=__version__)

    app.include_router(v1_router)
    return app


app = create_app()
