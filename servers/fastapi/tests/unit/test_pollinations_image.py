"""Tests for the keyless Pollinations image provider."""

from urllib.parse import urlparse

import pytest

from enums.image_provider import ImageProvider
from services.image_generation_service import (
    ImageGenerationService,
    POLLINATIONS_MAX_DIMENSION,
    _pollinations_request,
)
from utils.image_provider import get_selected_image_provider, is_pollinations_selected


def test_pollinations_request_encodes_the_prompt_and_keeps_the_slide_ratio():
    url, params = _pollinations_request(
        "a calm mountain lake at sunrise", (1280, 720)
    )

    parsed = urlparse(url)
    assert parsed.netloc == "image.pollinations.ai"
    assert "a%20calm%20mountain%20lake%20at%20sunrise" in parsed.path
    assert params["width"] == 1280
    assert params["height"] == 720
    assert params["nologo"] == "true"
    assert isinstance(params["seed"], int)


def test_pollinations_request_limits_large_slides_and_defaults_to_square():
    _, large = _pollinations_request("poster", (4000, 2000))
    assert max(large["width"], large["height"]) == POLLINATIONS_MAX_DIMENSION

    _, default = _pollinations_request("poster", None)
    assert (default["width"], default["height"]) == (1024, 1024)


def test_pollinations_is_selected_from_the_environment(monkeypatch):
    monkeypatch.setenv("IMAGE_PROVIDER", "pollinations")
    monkeypatch.setenv("DISABLE_IMAGE_GENERATION", "false")

    assert get_selected_image_provider() == ImageProvider.POLLINATIONS
    assert is_pollinations_selected()


def test_service_maps_pollinations_config_to_the_generator():
    service = ImageGenerationService(
        "unused", config={"IMAGE_PROVIDER": "pollinations"}
    )

    assert service.image_gen_func == service.generate_image_pollinations
    assert service.is_stock_provider_selected() is False


def test_service_rejects_unknown_provider_config():
    service = ImageGenerationService(
        "unused", config={"IMAGE_PROVIDER": "not-a-provider"}
    )

    assert service.image_gen_func is None


@pytest.mark.parametrize("prompt", ["", "   "])
def test_pollinations_request_tolerates_an_empty_prompt(prompt):
    url, params = _pollinations_request(prompt, (512, 512))

    assert url.endswith("/prompt/")
    assert params["width"] == 512
