import json
import httpx
from app.providers.runway import RunwayDevProvider, RATIO_MAP


def test_kling_45_uses_resolution_specific_pixel_ratios():
    assert RATIO_MAP["480p"]["16:9"] == "854:480"
    assert RATIO_MAP["1080p"]["16:9"] == "1920:1080"
    assert RATIO_MAP["480p"]["9:16"] == "480:854"
    assert RATIO_MAP["1080p"]["9:16"] == "1080:1920"


def test_submit_and_task_poll_follow_runway_task_contract():
    received = []

    def handler(request: httpx.Request) -> httpx.Response:
        received.append(request)
        if request.method == "POST":
            body = json.loads(request.content)
            assert request.url.path == "/v1/text_to_video"
            assert body == {
                "model": "kling_4_5",
                "promptText": "An anime hero walks through a moonlit garden.",
                "duration": 5,
                "ratio": "854:480",
            }
            assert "resolution" not in body
            return httpx.Response(200, json={"id": "task-123", "status": "PENDING"})
        assert request.url.path == "/v1/tasks/task-123"
        return httpx.Response(
            200,
            json={"id": "task-123", "status": "SUCCEEDED", "output": ["https://cdn.example/video.mp4?token=temp"]},
        )

    provider = RunwayDevProvider("test-api-key", transport=httpx.MockTransport(handler))
    submitted = provider.submit(
        model="kling_4_5",
        prompt="An anime hero walks through a moonlit garden.",
        duration=5,
        resolution="480p",
        aspect_ratio="16:9",
    )
    assert submitted.task_id == "task-123"
    assert submitted.status == "pending"

    completed = provider.get_task("task-123")
    assert completed.status == "succeeded"
    assert completed.output_url == "https://cdn.example/video.mp4?token=temp"
    assert len(received) == 2
    assert received[0].headers["X-Runway-Version"] == "2024-11-06"
    assert received[0].headers["Authorization"] == "Bearer test-api-key"


def test_provider_rejects_unimplemented_model_and_resolution():
    provider = RunwayDevProvider("test-api-key", transport=httpx.MockTransport(lambda _: httpx.Response(200, json={"id": "x"})))
    common = {"prompt": "A cinematic shot.", "duration": 5, "resolution": "480p", "aspect_ratio": "16:9"}
    try:
        provider.submit(model="other-model", **common)
    except ValueError as exc:
        assert "não habilitado" in str(exc)
    else:
        raise AssertionError("Unknown model should be rejected")

    try:
        provider.submit(model="kling_4_5", **{**common, "resolution": "720p"})
    except ValueError as exc:
        assert "480p ou 1080p" in str(exc)
    else:
        raise AssertionError("Unsupported resolution should be rejected")