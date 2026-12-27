from functools import lru_cache
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=(".env", "../.env.local"),
        extra="ignore",
        case_sensitive=False,
    )

    app_name: str = "Z-CRM"
    app_env: str = "development"
    database_url: str = "sqlite:///./data/z_crm.db"
    database_url_unpooled: str = ""
    jwt_secret_key: str = "dev-z-crm-secret-override-in-production"
    jwt_algorithm: str = "HS256"
    jwt_expire_minutes: int = 480
    cors_origins: str = "http://127.0.0.1:5174,http://localhost:5174"

    demo_admin_email: str = "admin@meridiancrm.demo"
    demo_admin_password: str = "Admin@12345"
    demo_manager_email: str = "manager@meridiancrm.demo"
    demo_manager_password: str = "Manager@12345"
    demo_exec_email: str = "exec@meridiancrm.demo"
    demo_exec_password: str = "Exec@12345"

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    return Settings()
