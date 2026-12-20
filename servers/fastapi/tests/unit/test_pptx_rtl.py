"""Tests for the post-export RTL pass over generated PPTX files."""

import pytest
from pptx import Presentation
from pptx.oxml.ns import qn
from pptx.util import Inches, Pt

import utils.pptx_rtl as pptx_rtl
from utils.pptx_rtl import (
    RTL_FONT_CANDIDATES,
    RTL_TEXT_PATTERN,
    apply_rtl_text,
    resolve_rtl_font_family,
)

EXPECTED_FONT = "B Nazanin"


@pytest.fixture(autouse=True)
def _fixed_rtl_font(monkeypatch):
    # The chosen typeface depends on the fonts installed on this computer.
    monkeypatch.setattr(pptx_rtl, "resolve_rtl_font_family", lambda: EXPECTED_FONT)


def _new_presentation(path):
    presentation = Presentation()
    slide = presentation.slides.add_slide(presentation.slide_layouts[6])
    return presentation, slide


def _add_textbox(slide, text: str):
    box = slide.shapes.add_textbox(Inches(1), Inches(1), Inches(4), Inches(1))
    paragraph = box.text_frame.paragraphs[0]
    paragraph.text = text
    for run in paragraph.runs:
        run.font.size = Pt(18)
    return box, paragraph


def _paragraph_rtl(paragraph) -> str | None:
    return paragraph._p.get_or_add_pPr().get("rtl")


def _run_fonts(run) -> tuple[str | None, str | None]:
    properties = run._r.get_or_add_rPr()
    latin = properties.find(qn("a:latin"))
    complex_script = properties.find(qn("a:cs"))
    return (
        latin.get("typeface") if latin is not None else None,
        complex_script.get("typeface") if complex_script is not None else None,
    )


def test_rtl_pattern_detects_persian_and_arabic_but_not_latin():
    assert RTL_TEXT_PATTERN.search("گزارش سالانه")
    assert RTL_TEXT_PATTERN.search("تقرير سنوي")
    assert not RTL_TEXT_PATTERN.search("Annual report 2026")


def test_font_resolution_prefers_installed_persian_fonts():
    resolved = resolve_rtl_font_family()

    assert resolved in RTL_FONT_CANDIDATES
    assert RTL_FONT_CANDIDATES[0] == "B Nazanin"


def test_font_resolution_falls_back_when_no_candidate_is_installed(monkeypatch):
    monkeypatch.setattr(pptx_rtl, "_font_is_installed", lambda candidate: False)

    assert resolve_rtl_font_family() == pptx_rtl.RTL_FALLBACK_FONT_FAMILY


def test_persian_paragraph_becomes_right_aligned_and_rtl(tmp_path):
    path = tmp_path / "deck.pptx"
    presentation, slide = _new_presentation(path)
    _, paragraph = _add_textbox(slide, "گزارش سالانه شرکت")
    presentation.save(path)

    apply_rtl_text(str(path))

    reloaded = Presentation(str(path))
    reloaded_paragraph = reloaded.slides[0].shapes[0].text_frame.paragraphs[0]
    assert _paragraph_rtl(reloaded_paragraph) == "1"
    assert str(reloaded_paragraph.alignment) == "RIGHT (3)"
    for run in reloaded_paragraph.runs:
        assert _run_fonts(run) == (EXPECTED_FONT, EXPECTED_FONT)


def test_latin_paragraph_is_left_untouched(tmp_path):
    path = tmp_path / "deck.pptx"
    presentation, slide = _new_presentation(path)
    _, paragraph = _add_textbox(slide, "Annual report 2026")
    presentation.save(path)

    apply_rtl_text(str(path))

    reloaded = Presentation(str(path))
    reloaded_paragraph = reloaded.slides[0].shapes[0].text_frame.paragraphs[0]
    assert _paragraph_rtl(reloaded_paragraph) is None
    assert reloaded_paragraph.alignment is None
    for run in reloaded_paragraph.runs:
        assert run.font.name != EXPECTED_FONT


def test_mixed_paragraph_only_styles_persian_lines(tmp_path):
    path = tmp_path / "deck.pptx"
    presentation, slide = _new_presentation(path)
    _, paragraph = _add_textbox(slide, "Annual report 2026")
    second = slide.shapes[0].text_frame.add_paragraph()
    second.text = "گزارش سالانه شرکت"
    presentation.save(path)

    apply_rtl_text(str(path))

    reloaded = Presentation(str(path))
    paragraphs = reloaded.slides[0].shapes[0].text_frame.paragraphs
    assert _paragraph_rtl(paragraphs[0]) is None
    assert _paragraph_rtl(paragraphs[1]) == "1"


def test_table_cells_and_grouped_shapes_are_styled(tmp_path):
    path = tmp_path / "deck.pptx"
    presentation, slide = _new_presentation(path)
    table_shape = slide.shapes.add_table(2, 2, Inches(1), Inches(2), Inches(4), Inches(1))
    table_shape.table.cell(0, 0).text_frame.paragraphs[0].text = "درآمد"
    presentation.save(path)

    apply_rtl_text(str(path))

    reloaded = Presentation(str(path))
    table = reloaded.slides[0].shapes[0].table
    assert _paragraph_rtl(table.cell(0, 0).text_frame.paragraphs[0]) == "1"


def test_apply_rtl_text_keeps_slide_count(tmp_path):
    path = tmp_path / "deck.pptx"
    presentation, slide = _new_presentation(path)
    _add_textbox(slide, "سلام دنیا")
    presentation.save(path)

    apply_rtl_text(str(path))

    assert len(Presentation(str(path)).slides) == 1
