from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from cryptography.fernet import Fernet
from .config import settings
from .db import Base, engine
from .routers import auth, projects, providers, generations, assets, agent_access

app = FastAPI(
    title=settings.app_name,
    version="0.3.0",
    description="Backend de produção audiovisual com IA, provedores assíncronos e controle de custos.",
    docs_url="/api/docs",
    openapi_url="/api/openapi.json",
)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_list,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)

app.include_router(auth.router, prefix="/api")
app.include_router(projects.router, prefix="/api")
app.include_router(providers.router, prefix="/api")
app.include_router(generations.router, prefix="/api")
app.include_router(assets.router, prefix="/api")
app.include_router(agent_access.router, prefix="/api")


@app.on_event("startup")
def startup():
    if settings.app_env == "production":
        if settings.app_secret_key.startswith("change-me") or len(settings.app_secret_key) < 32:
            raise RuntimeError("APP_SECRET_KEY precisa ser substituída por um segredo aleatório de pelo menos 32 caracteres.")
        try:
            Fernet(settings.app_fernet_key.encode())
        except Exception as exc:
            raise RuntimeError("APP_FERNET_KEY ausente ou inválida. Gere uma chave Fernet antes de iniciar em produção.") from exc
    if settings.app_env == "development":
        Base.metadata.create_all(bind=engine)


@app.get("/api/health", tags=["system"])
def health():
    return {"status": "ok", "service": settings.app_name, "version": "0.3.0", "environment": settings.app_env}