import pytest
from app.providers.registry import estimate_credits, list_models, resolve_model


def test_kling_45_catalog_is_enabled_with_correct_limits():
    model = resolve_model("runway_dev", "kling_4_5")
    assert model.min_duration == 3
    assert model.max_duration == 45
    assert model.resolutions == ("480p", "1080p")
    assert model.ratios == ("21:9", "16:9", "4:3", "1:1", "3:4", "9:16")
    assert list_models()[0]["enabled"] is True


def test_runway_published_rates_apply_minimum_and_round_up():
    model = resolve_model("runway_dev", "kling_4_5")
    assert estimate_credits(model, "480p", 3) == 20
    assert estimate_credits(model, "1080p", 3) == 74
    assert estimate_credits(model, "480p", 5) == 33
    assert estimate_credits(model, "1080p", 5) == 123


def test_estimator_rejects_unsupported_duration_or_resolution():
    model = resolve_model("runway_dev", "kling_4_5")
    with pytest.raises(ValueError):
        estimate_credits(model, "720p", 5)
    with pytest.raises(ValueError):
        estimate_credits(model, "480p", 46)


def test_provider_adapters_are_not_falsely_enabled():
    with pytest.raises(ValueError):
        resolve_model("higgsfield", "kling_4_5")