from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

ENV_FILE = Path(__file__).resolve().parents[2] / ".env"


def _split(value: str) -> list[str]:
    return [item.strip() for item in value.split(",") if item.strip()]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=ENV_FILE, env_file_encoding="utf-8", extra="ignore")

    groq_api_key: str = ""
    groq_model: str = "openai/gpt-oss-120b"
    groq_reasoning_effort: str = "low"
    max_completion_tokens: int = 4096
    request_timeout_seconds: float = 45
    total_timeout_seconds: float = 100
    cors_origins: str = "http://localhost:5173"
    allowed_hosts: str = "localhost,127.0.0.1"
    max_body_bytes: int = 100_000
    requests_per_minute: int = 10
    requests_per_day: int = 200
    enable_docs: bool = False

    @property
    def cors_origins_list(self) -> list[str]:
        return _split(self.cors_origins)

    @property
    def allowed_hosts_list(self) -> list[str]:
        return _split(self.allowed_hosts)


settings = Settings()
