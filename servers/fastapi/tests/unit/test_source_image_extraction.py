import asyncio
import io
import os
import re
import zipfile
from pathlib import Path
from types import SimpleNamespace

import pytest
from fastapi import HTTPException
from PIL import Image

from services.image_generation_service import ImageGenerationService
from services.source_image_extractor import extract_source_images
from utils.llm_calls import generate_smart_presentation as smart


def _image_bytes(color: tuple[int, int, int], size=(320, 240)) -> bytes:
    buffer = io.BytesIO()
    Image.new("RGB", size, color).save(buffer, "PNG")
    return buffer.getvalue()


def _write_pptx_with_picture(path: Path, picture_bytes: bytes) -> None:
    from pptx import Presentation
    from pptx.util import Inches

    presentation = Presentation()
    slide = presentation.slides.add_slide(presentation.slide_layouts[5])
    slide.shapes.title.text = "Solar farm at sunrise"
    slide.shapes.add_picture(
        io.BytesIO(picture_bytes), Inches(1), Inches(1.5), Inches(4), Inches(3)
    )
    presentation.save(str(path))


def test_extracts_images_from_pptx_docx_markdown_and_deduplicates(tmp_path, monkeypatch):
    app_data = tmp_path / "app_data"
    app_data.mkdir()
    monkeypatch.setenv("APP_DATA_DIRECTORY", str(app_data))
    monkeypatch.setenv("NEXT_PUBLIC_FAST_API", "")
    source_dir = tmp_path / "uploads"
    source_dir.mkdir()

    hero = _image_bytes((200, 80, 40))
    second = _image_bytes((40, 90, 200))
    pptx_path = source_dir / "deck.pptx"
    _write_pptx_with_picture(pptx_path, hero)

    docx_path = source_dir / "notes.docx"
    with zipfile.ZipFile(docx_path, "w") as archive:
        archive.writestr("word/document.xml", "<w:document><w:body><w:p><w:r><w:t>Factory floor</w:t></w:r></w:p></w:body></w:document>")
        archive.writestr("word/media/image1.png", hero)  # duplicate of the pptx hero
        archive.writestr("word/media/image2.png", second)

    (source_dir / "inline.png").write_bytes(second)  # duplicate of docx image2
    markdown_path = source_dir / "README.md"
    markdown_path.write_text("![Line chart](inline.png)\n", encoding="utf-8")

    images = extract_source_images(
        [str(pptx_path), str(docx_path), str(markdown_path)], limit=10
    )

    assert len(images) == 2
    assert [image.key for image in images] == ["src-1", "src-2"]
    assert images[0].caption == "Solar farm at sunrise"
    assert "Factory floor" in images[1].caption
    for image in images:
        assert image.url.startswith("/app_data/images/")
        assert image.url.endswith(".jpg")
        assert os.path.isfile(image.path)
        with Image.open(image.path) as saved:
            assert saved.format == "JPEG"
            assert saved.size == (320, 240)
    manifest_srcs = {entry["src"] for entry in [i.manifest_entry() for i in images]}
    assert len(manifest_srcs) == 2


def test_source_image_extraction_skips_missing_and_tiny_images(tmp_path, monkeypatch):
    app_data = tmp_path / "app_data"
    app_data.mkdir()
    monkeypatch.setenv("APP_DATA_DIRECTORY", str(app_data))
    monkeypatch.setenv("NEXT_PUBLIC_FAST_API", "")

    tiny = tmp_path / "tiny.png"
    tiny.write_bytes(_image_bytes((10, 20, 30), size=(32, 32)))
    broken = tmp_path / "broken.png"
    broken.write_bytes(b"not an image")

    assert extract_source_images([str(tiny), str(broken), str(tmp_path / "missing.pdf")]) == []


def test_smart_messages_list_source_images_for_reuse():
    messages = smart.get_smart_messages(
        content="Create a deck",
        n_slides=3,
        language="English",
        tone=None,
        verbosity=None,
        instructions=None,
        include_title_slide=True,
        include_table_of_contents=False,
        source_context="Source text",
        community_design_context="",
        source_images=[
            {
                "id": "src-1",
                "src": "/app_data/images/users/u/source-1.jpg",
                "description": "Solar farm at sunrise",
            }
        ],
    )
    user_prompt = messages[-1].content
    assert "Source images extracted" in user_prompt
    assert '"/app_data/images/users/u/source-1.jpg"' in user_prompt
    assert "Solar farm at sunrise" in user_prompt
    assert "data-source-image" in smart.SMART_DIRECT_HTML_PROMPT


_MANIFEST = [
    {"id": "src-1", "src": "/app_data/images/users/u/source-1.jpg", "description": "Solar farm"},
    {"id": "src-2", "src": "/app_data/images/users/u/source-2.jpg", "description": "Engineer"},
]


def test_resolve_source_images_prefers_real_photo_once_then_generates():
    used: set[str] = set()
    html = (
        '<img data-source-image="src-1" data-image-prompt="desert solar farm at sunset" '
        'data-image-aspect="landscape" class="h-full w-full object-cover" alt="" />'
        '<img data-source-image="src-1" data-image-prompt="solar panels close up at noon" '
        'data-image-aspect="portrait" class="h-full w-full object-cover" alt="" />'
        '<img data-source-image="src-2" class="h-full w-full object-cover" alt="" />'
        '<img data-source-image="src-2" class="h-full w-full object-cover" alt="" />'
    )

    first = smart.resolve_smart_source_images(html, _MANIFEST, used)
    second = smart.resolve_smart_source_images(
        '<img data-source-image="src-2" data-image-prompt="wind turbines" alt="" />',
        _MANIFEST,
        used,
    )

    tags = re.findall(r"<img\b[^>]*>", first)
    assert 'src="/app_data/images/users/u/source-1.jpg"' in tags[0]
    assert 'data-source-image="src-1"' in tags[0]
    assert "data-image-prompt" not in tags[0]
    # Repeated id keeps the fallback prompt and becomes a generated image.
    assert "src=" not in tags[1]
    assert "data-source-image" not in tags[1]
    assert 'data-image-prompt="solar panels close up at noon"' in tags[1]
    # Real source photo is used on the first slide that asks for it.
    assert 'src="/app_data/images/users/u/source-2.jpg"' in tags[2]
    # Second use without a fallback prompt reuses the photo instead of breaking.
    assert 'src="/app_data/images/users/u/source-2.jpg"' in tags[3]
    assert 'data-source-image="src-2"' in tags[3]
    # After every source id was used, a duplicate falls back to generation.
    assert "src=" not in second
    assert "data-source-image" not in second
    assert 'data-image-prompt="wind turbines"' in second
    assert used == {"src-1", "src-2"}


def test_resolve_source_images_fills_empty_and_unknown_tags():
    used: set[str] = set()
    html = (
        '<img data-source-image="src-9" data-image-prompt="robotic arm assembling a car" alt="" />'
        '<img data-source-image="src-1" alt="" />'
    )
    resolved = smart.resolve_smart_source_images(html, _MANIFEST, used)
    tags = re.findall(r"<img\b[^>]*>", resolved)
    assert 'data-image-prompt="robotic arm assembling a car"' in tags[0]
    assert "data-source-image" not in tags[0]
    assert 'src="/app_data/images/users/u/source-1.jpg"' in tags[1]

    bare = smart.resolve_smart_source_images("<img class=\"w-full\" alt=\"\" />", None, set())
    assert smart.DEFAULT_FALLBACK_IMAGE_PROMPT in bare
    assert "src=" not in bare


def test_collect_used_source_images_matches_absolute_saved_urls():
    used: set[str] = set()
    saved = (
        '<img data-source-image="src-1" src="http://127.0.0.1:8000/app_data/images/users/u/source-1.jpg" />'
        '<img src="/app_data/images/users/u/source-2.jpg" />'
    )
    smart._collect_used_source_images(saved, _MANIFEST, used)
    assert used == {"src-1", "src-2"}


def test_materialize_smart_slide_rewrites_source_image_urls(monkeypatch):
    from api.v1.ppt.endpoints import presentation as presentation_endpoint

    monkeypatch.setattr(
        presentation_endpoint,
        "normalize_slide_asset_url",
        lambda value: (
            f"http://127.0.0.1:8000{value}"
            if isinstance(value, str) and value.startswith("/app_data/")
            else value
        ),
    )
    service = SimpleNamespace(
        is_image_generation_disabled=True,
        image_gen_func=None,
    )
    html = (
        '<section data-slide-type="title" class="relative h-[720px] w-[1280px] overflow-hidden">'
        '<img src="/app_data/images/users/u/source-1.jpg" data-source-image="src-1" '
        'class="h-full w-full object-cover" alt="Solar farm" /></section>'
    )

    result = asyncio.run(
        presentation_endpoint._materialize_smart_slide_images(
            html, service, slide_index=0
        )
    )

    assert 'src="http://127.0.0.1:8000/app_data/images/users/u/source-1.jpg"' in result
    assert 'data-source-image="src-1"' in result


def test_chat_generate_assets_routes_source_image_to_editor():
    from services.chat.schemas import GenerateAssetsInput
    from services.chat.tools import ChatTools

    plain = GenerateAssetsInput(
        assets=[{"kind": "image", "prompt": "new photo of a factory"}]
    )
    assert plain.assets[0].source_image_url is None
    assert plain.assets[0].strength is None

    calls = []

    class _Memory:
        async def edit_image(self, prompt, source_image_url, strength=None):
            calls.append(("edit", prompt, source_image_url, strength))
            return "http://127.0.0.1:8000/app_data/images/users/u/edited.jpg"

        async def generate_image(self, prompt):
            calls.append(("generate", prompt))
            return "http://127.0.0.1:8000/app_data/images/users/u/new.jpg"

        async def generate_icon(self, query):
            raise AssertionError("icon generation is not expected here")

    tools = ChatTools(_Memory())
    result = asyncio.run(
        tools._generate_assets(
            {
                "assets": [
                    {
                        "kind": "image",
                        "prompt": "change the sky to a warm sunset",
                        "source_image_url": "/app_data/images/users/u/slide.jpg",
                        "strength": 0.6,
                    },
                    {
                        "kind": "image",
                        "prompt": "robotic arm in a modern factory",
                        "source_image_url": None,
                        "strength": None,
                    },
                ]
            }
        )
    )

    assert calls[0] == (
        "edit",
        "change the sky to a warm sunset",
        "/app_data/images/users/u/slide.jpg",
        0.6,
    )
    assert calls[1] == ("generate", "robotic arm in a modern factory")
    assert result["count"] == 2
    assert result["assets"][0]["url"].endswith("/edited.jpg")
    assert result["assets"][1]["url"].endswith("/new.jpg")


def test_generate_edited_image_validates_prompt_and_provider(tmp_path):
    local_service = ImageGenerationService(
        str(tmp_path), config={"IMAGE_PROVIDER": "local"}
    )
    with pytest.raises(HTTPException) as error:
        asyncio.run(
            local_service.generate_edited_image(
                source_image_path=str(tmp_path / "source.jpg"), prompt="   "
            )
        )
    assert error.value.status_code == 400

    other_service = ImageGenerationService(
        str(tmp_path), config={"IMAGE_PROVIDER": "pexels"}
    )
    with pytest.raises(HTTPException) as error:
        asyncio.run(
            other_service.generate_edited_image(
                source_image_path=str(tmp_path / "source.jpg"),
                prompt="make it sunset",
            )
        )
    assert error.value.status_code == 400
    assert "local image provider" in str(error.value.detail)


def test_materialize_saved_smart_html_resolves_turn_placeholders():
    import uuid as _uuid

    from services.chat.memory_layer import PresentationChatMemoryLayer

    memory = PresentationChatMemoryLayer(
        sql_session=None,
        presentation_id=_uuid.uuid4(),
        presentation_type="smart",
    )
    edited_url = "http://127.0.0.1:8000/app_data/images/users/u/edited.jpg"
    new_url = "http://127.0.0.1:8000/app_data/images/users/u/new.jpg"
    turn_assets = [
        {"kind": "image", "prompt": "change the sky to sunset", "url": edited_url},
        {"kind": "image", "prompt": "robotic arm", "url": new_url},
    ]
    assert memory._is_placeholder_img_src("{{ generated_asset_url }}")
    assert memory._is_placeholder_img_src("")
    assert memory._is_placeholder_img_src("{{url}}")
    assert not memory._is_placeholder_img_src(edited_url)

    html = (
        '<section><img class="h-full w-full object-cover" alt="" '
        'data-source-image="src-1" src="{{ generated_asset_url }}"/>'
        '<img class="h-full w-full object-cover" alt="" '
        'data-image-prompt="change the sky to sunset" data-image-aspect="landscape"/>'
        f'<img class="h-full w-full object-cover" src="{edited_url}"/></section>'
    )
    result = asyncio.run(
        memory._materialize_saved_smart_html(html, generated_assets=turn_assets)
    )

    assert re.findall(r'<img[^>]*\bsrc="([^"]+)"', result) == [
        new_url,
        edited_url,
        edited_url,
    ]
    assert "{{" not in result
    assert "data-source-image" not in result
    assert "data-image-prompt" not in result
    assert "data-image-aspect" not in result
    assert 'src=""' not in result
