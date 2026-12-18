import os
import tempfile
from pathlib import Path
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent.parent
load_dotenv(BASE_DIR / ".env")

IS_VERCEL = bool(os.getenv("VERCEL"))
_RAW_MONGO_URI = (
    os.getenv("MONGO_URI")
    or os.getenv("MONGODB_URI")
    or "mongodb://localhost:27017"
)


def _build_cors_origins() -> list[str]:
    origins = [
        origin.strip()
        for origin in os.getenv(
            "CORS_ORIGINS", "http://localhost:3000,http://127.0.0.1:3000"
        ).split(",")
        if origin.strip()
    ]
    for env_key in ("VERCEL_URL", "VERCEL_BRANCH_URL", "VERCEL_PROJECT_PRODUCTION_URL"):
        host = (os.getenv(env_key) or "").strip()
        if host:
            https_origin = host if host.startswith("http") else f"https://{host}"
            if https_origin not in origins:
                origins.append(https_origin)
    return origins


class Settings:
    PROJECT_NAME: str = "LingoLab API"
    VERSION: str = "2.4.0"
    IS_VERCEL: bool = IS_VERCEL
    MONGO_URI: str = _RAW_MONGO_URI.strip().strip('"').strip("'")
    MONGO_DB_NAME: str = (
        os.getenv("MONGO_DB_NAME") or os.getenv("MONGODB_DB") or "lingolab"
    ).strip()
    JWT_SECRET: str = os.getenv(
        "JWT_SECRET", "lingolab-dev-secret-key-2026-realtime-sync-sha256"
    )
    JWT_ALGORITHM: str = "HS256"
    JWT_EXPIRE_MINUTES: int = int(os.getenv("JWT_EXPIRE_MINUTES", "10080"))
    CORS_ORIGINS: list[str] = _build_cors_origins()
    MEDIA_DIR: Path = BASE_DIR / "media"
    DATA_DIR: Path = (
        Path(tempfile.gettempdir()) / "lingolab_data"
        if IS_VERCEL
        else BASE_DIR / "data"
    )


settings = Settings()
