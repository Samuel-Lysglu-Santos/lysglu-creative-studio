"""MCP tools for LYSGLU Studio. Credentials are scoped to the user's personal access token."""
import os
from pathlib import Path
from dotenv import load_dotenv
import httpx
from mcp.server.fastmcp import FastMCP

load_dotenv(Path(__file__).resolve().parents[2] / ".env")

API_URL = os.getenv("STUDIO_API_URL", "http://localhost:8000/api").rstrip("/")
ACCESS_TOKEN = os.getenv("STUDIO_MCP_ACCESS_TOKEN", "")
TIMEOUT = float(os.getenv("STUDIO_MCP_TIMEOUT", "30"))
mcp = FastMCP("LYSGLU Studio Production MCP")


def api(method: str, path: str, *, payload: dict | None = None):
    if not ACCESS_TOKEN:
        raise RuntimeError("STUDIO_MCP_ACCESS_TOKEN ausente. Gere um token em Configurações > Acesso de agentes e configure o MCP.")
    headers = {"Authorization": f"Bearer {ACCESS_TOKEN}"}
    with httpx.Client(timeout=TIMEOUT) as client:
        response = client.request(method, f"{API_URL}{path}", headers=headers, json=payload)
    if response.is_error:
        raise RuntimeError(f"Studio API {response.status_code}: {response.text[:1000]}")
    if response.status_code == 204:
        return {"status": "deleted"}
    return response.json()


@mcp.tool()
def studio_health() -> dict:
    """Confere se a API do estúdio está respondendo."""
    with httpx.Client(timeout=TIMEOUT) as client:
        response = client.get(API_URL.replace("/api", "/api/health"))
        response.raise_for_status()
        return response.json()


@mcp.tool()
def list_projects() -> list[dict]:
    """Lista projetos pertencentes ao usuário autenticado no MCP."""
    return api("GET", "/projects")


@mcp.tool()
def create_project(name: str, description: str = "", format: str = "film") -> dict:
    """Cria projeto de produção. Formatos: film, series, short, commercial, music-video."""
    return api("POST", "/projects", payload={"name": name, "description": description, "format": format})


@mcp.tool()
def list_video_models() -> list[dict]:
    """Lista modelos efetivamente habilitados no catálogo desta instalação."""
    return api("GET", "/providers").get("models", [])


@mcp.tool()
def quote_video_generation(
    project_id: str,
    prompt: str,
    provider: str = "runway_dev",
    model: str = "kling_4_5",
    duration: int = 5,
    resolution: str = "480p",
    aspect_ratio: str = "16:9",
    scene_id: str | None = None,
) -> dict:
    """Calcula estimativa e cria cotação. Não gasta créditos e não envia geração."""
    payload = {
        "project_id": project_id,
        "scene_id": scene_id,
        "provider": provider,
        "model": model,
        "prompt": prompt,
        "duration": duration,
        "resolution": resolution,
        "aspect_ratio": aspect_ratio,
    }
    return api("POST", "/generations/estimate", payload=payload)


@mcp.tool()
def submit_approved_generation(
    project_id: str,
    quote_id: str,
    prompt: str,
    provider: str = "runway_dev",
    model: str = "kling_4_5",
    duration: int = 5,
    resolution: str = "480p",
    aspect_ratio: str = "16:9",
    scene_id: str | None = None,
) -> dict:
    """Envia uma cotação já aprovada pelo usuário na interface do Studio. Não aprova cotações."""
    payload = {
        "project_id": project_id,
        "scene_id": scene_id,
        "provider": provider,
        "model": model,
        "prompt": prompt,
        "duration": duration,
        "resolution": resolution,
        "aspect_ratio": aspect_ratio,
        "quote_id": quote_id,
    }
    return api("POST", "/generations", payload=payload)


@mcp.tool()
def get_generation(generation_id: str) -> dict:
    """Consulta estado e entregável arquivado de um job de geração."""
    return api("GET", f"/generations/{generation_id}")


if __name__ == "__main__":
    mcp.run()