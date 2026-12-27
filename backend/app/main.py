from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api import admin, auth, crm, sales
from app.core.config import get_settings
from app.seed import seed_database


@asynccontextmanager
async def lifespan(_app: FastAPI):
    seed_database(force=False)
    yield


def create_app() -> FastAPI:
    s = get_settings()
    app = FastAPI(title="Z-CRM API — Meridian Cloud Systems", version="1.0.0", lifespan=lifespan)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=s.cors_origin_list,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    @app.get("/health", tags=["Health"])
    def health():
        return {"status": "ok", "app": s.app_name, "env": s.app_env}

    app.include_router(auth.router)
    app.include_router(crm.router)
    app.include_router(sales.router)
    app.include_router(admin.router)
    return app


app = create_app()
