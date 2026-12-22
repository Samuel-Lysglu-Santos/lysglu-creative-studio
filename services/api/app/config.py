from functools import lru_cache
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parents[3]
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=ROOT_DIR / ".env", extra="ignore")
    app_env: str = "development"
    app_name: str = "LYSGLU Studio"
    app_secret_key: str = "change-me-before-production"
    app_fernet_key: str = ""
    access_token_expire_minutes: int = 720
    cors_origins: str = "http://localhost:5173"
    database_url: str = "sqlite:///./lysglu_studio.db"
    redis_url: str = "redis://localhost:6379/0"
    s3_endpoint_url: str = "http://localhost:9000"
    s3_access_key: str = "lysglu-minio"
    s3_secret_key: str = "change-me"
    s3_bucket: str = "studio-assets"
    s3_region: str = "us-east-1"
    s3_public_endpoint: str = "http://localhost:9000"
    studio_api_url: str = "http://localhost:8000/api"
    studio_mcp_access_token: str = ""

    @property
    def cors_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()