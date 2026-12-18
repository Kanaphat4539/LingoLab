from contextlib import asynccontextmanager
from typing import Any
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app.core.config import settings
from app.core.database import (
    close_database,
    db_state,
    ensure_database_initialized,
)
from app.routers import analytics, auth, sessions, ws_sync


def _prepare_media_dir() -> bool:
    if settings.MEDIA_DIR.exists():
        return True
    if settings.IS_VERCEL:
        return False
    try:
        (settings.MEDIA_DIR / "audio").mkdir(parents=True, exist_ok=True)
        return True
    except OSError:
        return False


@asynccontextmanager
async def lifespan(app: FastAPI):
    _prepare_media_dir()
    await ensure_database_initialized()
    yield
    await close_database()


app = FastAPI(
    title=settings.PROJECT_NAME,
    version=settings.VERSION,
    description="LingoLab Gamified TOEIC & Exit Exam Prep API with Cross-Device Realtime Sync",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS + ["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def ensure_db_ready_middleware(request: Request, call_next):
    if not request.url.path.startswith("/media"):
        await ensure_database_initialized()
    return await call_next(request)


if _prepare_media_dir():
    app.mount("/media", StaticFiles(directory=str(settings.MEDIA_DIR)), name="media")

app.include_router(auth.router)
app.include_router(sessions.router)
app.include_router(analytics.router)
app.include_router(ws_sync.router)


@app.get("/api/health")
async def health_check() -> dict[str, Any]:
    return {
        "status": "ok",
        "service": settings.PROJECT_NAME,
        "version": settings.VERSION,
        "db_mode": db_state.mode,
        "vercel": settings.IS_VERCEL,
    }
