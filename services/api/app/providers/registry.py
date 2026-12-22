from dataclasses import dataclass
from typing import Any
import math


@dataclass(frozen=True)
class ModelDefinition:
    provider: str
    model_id: str
    name: str
    modality: str
    resolutions: tuple[str, ...]
    min_duration: int
    max_duration: int
    ratios: tuple[str, ...]
    pricing: dict[str, float]
    min_credits: dict[str, float]
    pricing_source: str
    price_checked_at: str
    enabled: bool = True


MODELS: dict[str, ModelDefinition] = {
    "runway_dev:kling_4_5": ModelDefinition(
        provider="runway_dev",
        model_id="kling_4_5",
        name="Kling 4.5",
        modality="text_to_video",
        resolutions=("480p", "1080p"),
        min_duration=3,
        max_duration=45,
        ratios=("21:9", "16:9", "4:3", "1:1", "3:4", "9:16"),
        pricing={"480p": 6.6, "1080p": 24.6},
        min_credits={"480p": 20, "1080p": 74},
        pricing_source="Runway Dev pricing documentation. Published API rate snapshot; not a live account quote.",
        price_checked_at="2026-12-21",
    )
}


def list_models() -> list[dict[str, Any]]:
    return [
        {
            "provider": m.provider,
            "model": m.model_id,
            "name": m.name,
            "modality": m.modality,
            "resolutions": list(m.resolutions),
            "min_duration": m.min_duration,
            "max_duration": m.max_duration,
            "ratios": list(m.ratios),
            "pricing_source": m.pricing_source,
            "price_checked_at": m.price_checked_at,
            "enabled": m.enabled,
        }
        for m in MODELS.values()
    ]


def resolve_model(provider: str, model_id: str) -> ModelDefinition:
    key = f"{provider}:{model_id}"
    model = MODELS.get(key)
    if not model or not model.enabled:
        raise ValueError("Esse modelo ainda não está habilitado no catálogo funcional desta versão.")
    return model


def estimate_credits(model: ModelDefinition, resolution: str, duration: int) -> int:
    """Published-rate estimate rounded like Runway Dev; not a live account quote."""
    if resolution not in model.pricing or resolution not in model.min_credits:
        raise ValueError(f"Resolução sem preço cadastrado: {resolution}")
    if duration < model.min_duration or duration > model.max_duration:
        raise ValueError("Duração fora dos limites do modelo")
    return max(int(model.min_credits[resolution]), math.ceil(model.pricing[resolution] * duration))