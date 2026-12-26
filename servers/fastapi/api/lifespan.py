from contextlib import asynccontextmanager
from datetime import datetime
import logging
import os
import threading
import time

from fastapi import FastAPI

from migrations import migrate_database_on_startup
from services.database import async_session_maker, create_db_and_tables, dispose_engines
from services.async_tasks import fail_interrupted_async_tasks
from services.provider_settings import CODEX_MANAGED_FIELDS, migrate_provider_settings_from_file
from templates.default_templates import import_default_templates_on_startup
from utils.get_env import get_app_data_directory_env
from utils.user_config import update_env_with_user_config
from api.v1.auth.bootstrap import bootstrap_database_admin

logger = logging.getLogger(__name__)


def _configure_application_logging() -> None:
    """Honor LOG_LEVEL (default INFO) so template/export diagnostics are visible."""
    raw = (os.getenv("LOG_LEVEL") or "INFO").strip().upper()
    level = getattr(logging, raw, logging.INFO)
    root_logger = logging.getLogger()
    root_logger.setLevel(level)

    if root_logger.handlers:
        return

    logger_cursor: logging.Logger | None = logging.getLogger("uvicorn.error")
    visible_handlers: list[logging.Handler] = []
    while logger_cursor is not None:
        visible_handlers.extend(logger_cursor.handlers)
        if not logger_cursor.propagate:
            break
        logger_cursor = logger_cursor.parent

    for handler in visible_handlers:
        root_logger.addHandler(handler)

    if not root_logger.handlers:
        logging.basicConfig(level=level)


def _local_image_preload_requested() -> bool:
    return (os.getenv("LOCAL_IMAGE_PRELOAD") or "").strip().lower() in {
        "1",
        "true",
        "yes",
        "on",
    }


def _write_local_image_model_status(ok: bool, error: str, elapsed: float) -> None:
    try:
        log_dir = os.path.join(get_app_data_directory_env(), "logs")
        os.makedirs(log_dir, exist_ok=True)
        line = (
            f"{datetime.now().isoformat(timespec='seconds')} "
            f"ready={'true' if ok else 'false'} elapsed={elapsed:.1f}s "
            f"error={error.replace(chr(10), ' ')[:500]}\n"
        )
        with open(os.path.join(log_dir, "image_model.log"), "a", encoding="utf-8") as handle:
            handle.write(line)
    except Exception:
        logger.debug("Could not write image model status log", exc_info=True)


def _preload_local_image_model() -> None:
    started = time.monotonic()
    try:
        from utils.local_image_generator import (
            get_local_pipeline_error,
            warm_local_image_pipeline,
        )

        ok = warm_local_image_pipeline()
        error = "" if ok else (get_local_pipeline_error() or "unknown error")
        elapsed = time.monotonic() - started
        _write_local_image_model_status(ok, error, elapsed)
        if ok:
            logger.info("Local image model ready in %.1fs", elapsed)
        else:
            logger.warning("Local image model preload failed: %s", error)
    except Exception as exc:
        elapsed = time.monotonic() - started
        error = f"{type(exc).__name__}: {exc}"
        _write_local_image_model_status(False, error, elapsed)
        logger.warning("Local image model preload error: %s", error)


@asynccontextmanager
async def app_lifespan(_: FastAPI):
    """
    Lifespan context manager for FastAPI application.
    Initializes the application data directory, runs Alembic migrations when
    MIGRATE_DATABASE_ON_STARTUP=true, creates any missing tables, bootstraps
    the primary administrator from legacy/env credentials (if provided), and loads
    provider configuration. Provider availability is checked when it is used so account
    setup and status remain available on an unconfigured instance.
    """
    _configure_application_logging()
    os.makedirs(get_app_data_directory_env(), exist_ok=True)
    await migrate_database_on_startup()
    await create_db_and_tables()
    await bootstrap_database_admin()
    codex_environment = {key: os.environ[key] for key in CODEX_MANAGED_FIELDS if key in os.environ}
    async with async_session_maker() as session:
        # BackgroundTasks are process-local and cannot resume after a restart.
        # Resolve their persisted rows before accepting polling requests.
        await fail_interrupted_async_tasks(session)
        await migrate_provider_settings_from_file(session, codex_environment=codex_environment)
    await import_default_templates_on_startup()
    update_env_with_user_config()
    if _local_image_preload_requested():
        # Warm the offline diffusion model after the API is ready so the user
        # can create a presentation immediately without a cold-start delay.
        threading.Thread(
            target=_preload_local_image_model,
            name="local-image-preload",
            daemon=True,
        ).start()
    yield
    # Shutdown: release all database connections to prevent stale/leaked pools.
    await dispose_engines()
