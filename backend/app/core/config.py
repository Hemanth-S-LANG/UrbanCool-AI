from pydantic_settings import BaseSettings
from typing import List


class Settings(BaseSettings):
    DATABASE_URL: str = "postgresql://postgres:postgres@localhost:5432/urbanheat_ai"
    CORS_ORIGINS: str = "http://localhost:5173"
    GEE_SERVICE_ACCOUNT: str = ""
    GEE_KEY_FILE: str = ""
    DATA_MODE: str = "sample"
    GEMINI_API_KEY: str = ""
    GROQ_API_KEY: str = ""

    @property
    def cors_origins_list(self) -> List[str]:
        return [o.strip() for o in self.CORS_ORIGINS.split(",")]

    class Config:
        env_file = ".env"
        extra = "ignore"   # silently ignore any unknown env vars


settings = Settings()
