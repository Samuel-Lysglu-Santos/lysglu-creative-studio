from dataclasses import dataclass
from typing import Any
import httpx

RUNWAY_BASE = "https://api.dev.runwayml.com"
RUNWAY_VERSION = "2024-11-06"
RATIO_MAP = {
    "480p": {
        "21:9": "992:432",
        "16:9": "854:480",
        "4:3": "752:560",
        "1:1": "640:640",
        "3:4": "560:752",
        "9:16": "480:854",
    },
    "1080p": {
        "21:9": "2206:946",
        "16:9": "1920:1080",
        "4:3": "1664:1248",
        "1:1": "1440:1440",
        "3:4": "1248:1664",
        "9:16": "1080:1920",
    },
}


@dataclass
class ProviderTask:
    task_id: str
    status: str
    output_url: str | None = None
    error: str | None = None
    raw: dict[str, Any] | None = None


class RunwayDevProvider:
    provider_id = "runway_dev"

    def __init__(self, api_key: str, timeout: float = 60, transport: httpx.BaseTransport | None = None):
        self.api_key = api_key
        self.timeout = timeout
        self.transport = transport

    def _headers(self) -> dict[str, str]:
        return {
            "Authorization": f"Bearer {self.api_key}",
            "Content-Type": "application/json",
            "X-Runway-Version": RUNWAY_VERSION,
        }

    def submit(self, *, model: str, prompt: str, duration: int, resolution: str, aspect_ratio: str) -> ProviderTask:
        if model != "kling_4_5":
            raise ValueError(f"Modelo não habilitado neste adapter inicial: {model}")
        if resolution not in {"480p", "1080p"}:
            raise ValueError("Kling 4.5 via Runway Dev aceita 480p ou 1080p neste perfil.")
        if aspect_ratio not in RATIO_MAP[resolution]:
            raise ValueError(f"Proporção {aspect_ratio} não disponível em {resolution}.")
        payload = {
            "model": model,
            "promptText": prompt,
            "duration": duration,
            "ratio": RATIO_MAP[resolution][aspect_ratio],
        }
        with httpx.Client(timeout=self.timeout, transport=self.transport) as client:
            response = client.post(f"{RUNWAY_BASE}/v1/text_to_video", headers=self._headers(), json=payload)
        self._raise_for_provider(response)
        data = response.json()
        task_id = data.get("id")
        if not task_id:
            raise RuntimeError(f"Runway respondeu sem task id: {data}")
        return ProviderTask(task_id=task_id, status=(data.get("status") or "PENDING").lower(), raw=data)

    def get_task(self, task_id: str) -> ProviderTask:
        with httpx.Client(timeout=self.timeout, transport=self.transport) as client:
            response = client.get(f"{RUNWAY_BASE}/v1/tasks/{task_id}", headers=self._headers())
        self._raise_for_provider(response)
        data = response.json()
        status = (data.get("status") or "PENDING").lower()
        outputs = data.get("output") or []
        output_url = outputs[0] if outputs and isinstance(outputs[0], str) else None
        error = data.get("failure") or data.get("error")
        return ProviderTask(task_id=task_id, status=status, output_url=output_url, error=str(error) if error else None, raw=data)

    @staticmethod
    def _raise_for_provider(response: httpx.Response) -> None:
        if response.is_error:
            message = response.text[:1200]
            if response.status_code in (401, 403):
                raise PermissionError(f"Runway recusou a chave ou o acesso ao modelo (HTTP {response.status_code}): {message}")
            if response.status_code == 429:
                raise RuntimeError(f"Limite de requisições do Runway atingido: {message}")
            raise RuntimeError(f"Erro Runway HTTP {response.status_code}: {message}")