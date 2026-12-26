"""Extract real images from user input files (PDF, PPTX, DOCX, Markdown, images).

The Smart presentation generator can reuse these existing images instead of
drawing a new generated picture for every slide. Extracted files are stored in
the owner-scoped images directory so they are served under /app_data/images.
"""

from __future__ import annotations

import hashlib
import io
import logging
import os
import re
import uuid
import zipfile
from dataclasses import dataclass
from pathlib import Path
from typing import Callable, Iterable, Sequence
from urllib.parse import unquote, urlparse

from PIL import Image

from constants.documents import (
    HTML_EXTENSIONS,
    IMAGE_EXTENSIONS,
    PDF_EXTENSIONS,
    POWERPOINT_EXTENSIONS,
    TEXT_EXTENSIONS,
    WORD_EXTENSIONS,
)
from utils.asset_directory_utils import (
    filesystem_image_path_to_app_data_url,
    get_images_directory,
)
from utils.get_env import get_temp_directory_env

LOGGER = logging.getLogger(__name__)

MAX_SOURCE_IMAGES = 24
MIN_SIDE = 96
MIN_AREA = 24_000
MAX_ASPECT_RATIO = 6.0
MAX_CAPTION_CHARS = 200
MAX_FILE_BYTES = 30 * 1024 * 1024

_MARKDOWN_IMAGE_RE = re.compile(r"!\[([^\]]*)\]\(\s*<?([^)\s>]+)>?(?:\s+[\"'][^\"']*[\"'])?\s*\)")
_HTML_IMAGE_RE = re.compile(r"<img\b[^>]*>", re.IGNORECASE)
_HTML_ATTR_RE = re.compile(
    r"\b(src|alt)\s*=\s*(?:\"([^\"]*)\"|'([^']*)'|([^\s>]+))", re.IGNORECASE
)


@dataclass
class SourceImage:
    key: str
    path: str
    url: str
    caption: str
    source_file: str
    width: int
    height: int

    def manifest_entry(self) -> dict[str, str]:
        return {
            "id": self.key,
            "src": self.url,
            "description": self.caption,
        }


def _clean_caption(value: str, fallback: str = "") -> str:
    text = re.sub(r"\s+", " ", (value or "")).strip()
    if not text:
        text = re.sub(r"[_\-]+", " ", Path(fallback).stem).strip()
    return text[:MAX_CAPTION_CHARS]


def _relative_app_data_url(path: str) -> str:
    """Return a same-origin /app_data/... URL for the extracted image.

    The Smart slide validator rejects absolute external URLs in model output,
    and saved slides are normalized back to same-origin paths on resume.
    """
    url = filesystem_image_path_to_app_data_url(path)
    if url.startswith(("http://", "https://")):
        parsed = urlparse(url).path or url
        return unquote(parsed)
    return url


def _normalize_image_bytes(data: bytes) -> tuple[bytes, int, int] | None:
    try:
        with Image.open(io.BytesIO(data)) as raw:
            if getattr(raw, "is_animated", False):
                raw.seek(0)
            raw.load()
            image = raw.convert("RGB")
    except Exception:
        return None
    width, height = image.size
    if min(width, height) < MIN_SIDE or width * height < MIN_AREA:
        return None
    if max(width, height) / max(1, min(width, height)) > MAX_ASPECT_RATIO:
        return None
    # Cap very large figures; they are only displayed inside a slide panel.
    max_side = 1400
    if max(width, height) > max_side:
        scale = max_side / float(max(width, height))
        image = image.resize(
            (max(1, int(width * scale)), max(1, int(height * scale))),
            Image.LANCZOS,
        )
        width, height = image.size
    out = io.BytesIO()
    image.save(out, "JPEG", quality=88, optimize=True)
    return out.getvalue(), width, height


class _Collector:
    def __init__(self, limit: int):
        self.limit = limit
        self.images: list[SourceImage] = []
        self._seen: set[str] = set()

    @property
    def full(self) -> bool:
        return len(self.images) >= self.limit

    def _fingerprint(self, data: bytes) -> str:
        try:
            with Image.open(io.BytesIO(data)) as image:
                thumb = image.convert("RGB").resize((16, 16), Image.BILINEAR)
                size_key = f"{image.size[0]}x{image.size[1]}".encode("ascii")
                return hashlib.sha256(thumb.tobytes() + size_key).hexdigest()
        except Exception:
            return hashlib.sha256(data).hexdigest()

    def add_bytes(
        self, data: bytes, caption: str, source_file: str, *, min_side: int = MIN_SIDE
    ) -> None:
        if self.full or not data or len(data) > MAX_FILE_BYTES:
            return
        normalized = _normalize_image_bytes(data)
        if normalized is None:
            return
        jpeg_bytes, width, height = normalized
        if min(width, height) < min_side:
            return
        fingerprint = self._fingerprint(jpeg_bytes)
        if fingerprint in self._seen:
            return
        self._seen.add(fingerprint)
        directory = get_images_directory()
        os.makedirs(directory, exist_ok=True)
        destination = os.path.join(
            directory, f"source-{uuid.uuid4().hex}.jpg"
        )
        with open(destination, "wb") as handle:
            handle.write(jpeg_bytes)
        self.images.append(
            SourceImage(
                key=f"src-{len(self.images) + 1}",
                path=destination,
                url=_relative_app_data_url(destination),
                caption=_clean_caption(caption, os.path.basename(source_file)),
                source_file=os.path.basename(source_file),
                width=width,
                height=height,
            )
        )

    def add_path(self, path: str, caption: str, source_file: str) -> None:
        try:
            if os.path.getsize(path) > MAX_FILE_BYTES:
                return
            with open(path, "rb") as handle:
                self.add_bytes(handle.read(), caption, source_file)
        except OSError:
            return


def _extract_pptx(file_path: str, collector: _Collector) -> None:
    try:
        from pptx import Presentation
        from pptx.enum.shapes import MSO_SHAPE_TYPE
    except Exception:
        _extract_zip_media(file_path, collector, ("ppt/media/",), "")
        return

    try:
        presentation = Presentation(file_path)
    except Exception:
        _extract_zip_media(file_path, collector, ("ppt/media/",), "")
        return

    def iter_pictures(shapes):
        for shape in shapes:
            try:
                if shape.shape_type == MSO_SHAPE_TYPE.GROUP:
                    yield from iter_pictures(shape.shapes)
                elif hasattr(shape, "image"):
                    yield shape
            except Exception:
                continue

    for slide in presentation.slides:
        slide_text = " ".join(
            shape.text_frame.text
            for shape in slide.shapes
            if getattr(shape, "has_text_frame", False) and shape.text_frame.text
        )
        for picture in iter_pictures(slide.shapes):
            if collector.full:
                return
            try:
                image = picture.image
                data = image.blob
            except Exception:
                continue
            collector.add_bytes(data, slide_text, file_path)


def _extract_zip_media(
    file_path: str, collector: _Collector, prefixes: tuple[str, ...], caption: str
) -> None:
    try:
        with zipfile.ZipFile(file_path) as archive:
            names = sorted(
                name
                for name in archive.namelist()
                if name.lower().endswith(
                    (".png", ".jpg", ".jpeg", ".gif", ".bmp", ".webp", ".tif", ".tiff")
                )
                and any(name.startswith(prefix) for prefix in prefixes)
            )
            for name in names:
                if collector.full:
                    return
                try:
                    info = archive.getinfo(name)
                    if info.file_size > MAX_FILE_BYTES:
                        continue
                    data = archive.read(name)
                except Exception:
                    continue
                collector.add_bytes(data, caption, os.path.basename(name))
    except Exception as exc:
        LOGGER.debug("ZIP media extraction failed for %s: %s", file_path, exc)


def _extract_docx(file_path: str, collector: _Collector) -> None:
    with zipfile.ZipFile(file_path) as archive:
        try:
            document_xml = archive.read("word/document.xml").decode("utf-8", "ignore")
            text = re.sub(r"<[^>]+>", " ", document_xml)
            text = re.sub(r"\s+", " ", text).strip()[:MAX_CAPTION_CHARS]
        except Exception:
            text = ""
    _extract_zip_media(file_path, collector, ("word/media/",), text)


def _extract_pdf(file_path: str, collector: _Collector) -> None:
    import pdfplumber

    with pdfplumber.open(file_path) as pdf:
        for page in pdf.pages:
            if collector.full:
                return
            try:
                page_text = (page.extract_text() or "").strip()
            except Exception:
                page_text = ""
            caption = re.sub(r"\s+", " ", page_text.split("\n")[0] if page_text else "")[:MAX_CAPTION_CHARS]
            try:
                page_images = list(page.images or [])
            except Exception:
                page_images = []
            for image_info in page_images:
                if collector.full:
                    return
                try:
                    x0 = float(image_info["x0"])
                    x1 = float(image_info["x1"])
                    top = float(image_info["top"])
                    bottom = float(image_info["bottom"])
                except Exception:
                    continue
                if x1 - x0 < 56 or bottom - top < 56:
                    continue
                if (x1 - x0) * (bottom - top) < 5_000:
                    continue
                try:
                    crop = page.crop((x0, top, x1, bottom))
                    rendered = crop.to_image(resolution=144).original
                    buffer = io.BytesIO()
                    rendered.convert("RGB").save(buffer, "PNG")
                    collector.add_bytes(buffer.getvalue(), caption, file_path)
                except Exception:
                    continue


def _resolve_local_reference(reference: str, base_dir: str) -> str | None:
    if not reference or reference.startswith(("http://", "https://", "data:", "//")):
        return None
    decoded = unquote(reference.split("#", 1)[0].split("?", 1)[0]).strip()
    if not decoded or decoded.lower().startswith("file:"):
        return None
    candidate = (
        decoded if os.path.isabs(decoded) else os.path.join(base_dir, decoded)
    )
    if not os.path.isfile(candidate):
        return None
    # Only allow references to files inside the uploaded temp area.
    temp_root = get_temp_directory_env()
    if temp_root:
        try:
            roots = [os.path.realpath(temp_root)]
            real_candidate = os.path.realpath(candidate)
            if not any(
                os.path.commonpath([root, real_candidate]) == root for root in roots
            ):
                return None
        except (OSError, ValueError):
            return None
    return candidate


def _extract_text_references(file_path: str, collector: _Collector) -> None:
    try:
        raw = Path(file_path).read_text(encoding="utf-8", errors="replace")
    except OSError:
        return
    base_dir = os.path.dirname(file_path)
    references: list[tuple[str, str]] = [
        (match.group(2), match.group(1)) for match in _MARKDOWN_IMAGE_RE.finditer(raw)
    ]
    for tag in _HTML_IMAGE_RE.findall(raw):
        attrs = {
            (match.group(1) or "").lower(): unquote(
                match.group(2) or match.group(3) or match.group(4) or ""
            )
            for match in _HTML_ATTR_RE.finditer(tag)
        }
        if attrs.get("src"):
            references.append((attrs["src"], attrs.get("alt", "")))
    for reference, alt in references:
        if collector.full:
            return
        resolved = _resolve_local_reference(reference, base_dir)
        if resolved:
            collector.add_path(resolved, alt, file_path)


def _extract_image_file(file_path: str, collector: _Collector) -> None:
    collector.add_path(file_path, Path(file_path).stem, file_path)


def extract_source_images(
    file_paths: Sequence[str] | None, *, limit: int = MAX_SOURCE_IMAGES
) -> list[SourceImage]:
    """Extract up to ``limit`` real images from the supplied source files.

    Failures per file are logged and never abort presentation generation.
    """
    collector = _Collector(limit)
    for file_path in file_paths or []:
        if collector.full:
            break
        if not file_path or not os.path.isfile(file_path):
            continue
        extension = Path(file_path).suffix.lower()
        try:
            if extension in PDF_EXTENSIONS:
                _extract_pdf(file_path, collector)
            elif extension in POWERPOINT_EXTENSIONS:
                _extract_pptx(file_path, collector)
            elif extension in WORD_EXTENSIONS:
                if extension == ".docx":
                    _extract_docx(file_path, collector)
                else:
                    _extract_zip_media(
                        file_path, collector, ("word/media/", "Pictures/"), ""
                    )
            elif extension in IMAGE_EXTENSIONS:
                _extract_image_file(file_path, collector)
            elif extension in TEXT_EXTENSIONS or extension in HTML_EXTENSIONS:
                _extract_text_references(file_path, collector)
        except Exception as exc:
            LOGGER.warning(
                "Could not extract images from %s: %s",
                os.path.basename(file_path),
                exc,
            )
    return collector.images
