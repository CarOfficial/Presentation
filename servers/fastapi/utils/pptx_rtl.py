"""Apply right-to-left formatting to Persian text in an exported PPTX file."""

import os
import re
import sys
from functools import lru_cache

from pptx import Presentation
from pptx.enum.shapes import MSO_SHAPE_TYPE
from pptx.enum.text import PP_ALIGN
from pptx.oxml.ns import qn

RTL_TEXT_PATTERN = re.compile(
    "[\u0590-\u05ff\u0600-\u06ff\u0700-\u074f\u0750-\u077f"
    "\u08a0-\u08ff\ufb50-\ufdff\ufe70-\ufeff]"
)

# Ordered by preference: a font the user installed on this computer always wins,
# so the exported file opens with the same glyphs the user sees in the app.
RTL_FONT_CANDIDATES = (
    "B Nazanin",
    "Vazirmatn",
    "Vazir",
    "IRANSansX",
    "IRANSans",
    "Shabnam",
    "Sahel",
    "Samim",
    "Tahoma",
)
RTL_FALLBACK_FONT_FAMILY = "B Nazanin"


def _system_font_directories() -> list[str]:
    if os.name == "nt":
        windir = os.environ.get("WINDIR") or r"C:\Windows"
        local_app_data = os.environ.get("LOCALAPPDATA") or ""
        return [
            os.path.join(windir, "Fonts"),
            os.path.join(local_app_data, "Microsoft", "Windows", "Fonts"),
        ]
    if sys.platform == "darwin":
        return [
            "/Library/Fonts",
            "/System/Library/Fonts",
            os.path.expanduser("~/Library/Fonts"),
        ]
    return [
        "/usr/share/fonts",
        "/usr/local/share/fonts",
        os.path.expanduser("~/.fonts"),
        os.path.expanduser("~/.local/share/fonts"),
    ]


@lru_cache(maxsize=1)
def _installed_font_file_names() -> frozenset[str]:
    names: set[str] = set()
    for directory in _system_font_directories():
        try:
            entries = os.listdir(directory)
        except OSError:
            continue
        for entry in entries:
            names.add(re.sub(r"[^a-z0-9]", "", entry.lower()))
    return frozenset(names)


def _font_is_installed(candidate: str) -> bool:
    normalized = re.sub(r"[^a-z0-9]", "", candidate.lower())
    if not normalized:
        return False
    return any(name.startswith(normalized) for name in _installed_font_file_names())


def resolve_rtl_font_family() -> str:
    """Return the preferred RTL typeface that this computer has installed."""
    for candidate in RTL_FONT_CANDIDATES:
        if _font_is_installed(candidate):
            return candidate
    return RTL_FALLBACK_FONT_FAMILY


def _set_run_font(run, font_family: str) -> None:
    run.font.name = font_family
    run_properties = run._r.get_or_add_rPr()
    complex_script_font = run_properties.find(qn("a:cs"))
    if complex_script_font is None:
        complex_script_font = run_properties.makeelement(qn("a:cs"), {})
        run_properties.append(complex_script_font)
    complex_script_font.set("typeface", font_family)


def _style_paragraph(paragraph, font_family: str) -> None:
    text = paragraph.text
    if not text or not RTL_TEXT_PATTERN.search(text):
        return

    paragraph.alignment = PP_ALIGN.RIGHT
    paragraph_properties = paragraph._p.get_or_add_pPr()
    paragraph_properties.set("rtl", "1")
    for run in paragraph.runs:
        _set_run_font(run, font_family)


def _style_text_frame(text_frame, font_family: str) -> None:
    for paragraph in text_frame.paragraphs:
        _style_paragraph(paragraph, font_family)


def _style_shapes(shapes, font_family: str) -> None:
    for shape in shapes:
        if shape.shape_type == MSO_SHAPE_TYPE.GROUP:
            _style_shapes(shape.shapes, font_family)
            continue
        if getattr(shape, "has_text_frame", False):
            _style_text_frame(shape.text_frame, font_family)
        if getattr(shape, "has_table", False):
            for row in shape.table.rows:
                for cell in row.cells:
                    _style_text_frame(cell.text_frame, font_family)


def apply_rtl_text(pptx_path: str) -> None:
    """Right-align Persian paragraphs and use an installed RTL typeface for them."""
    font_family = resolve_rtl_font_family()
    presentation = Presentation(pptx_path)
    for slide in presentation.slides:
        _style_shapes(slide.shapes, font_family)
        if slide.has_notes_slide:
            _style_shapes(slide.notes_slide.shapes, font_family)
    presentation.save(pptx_path)
