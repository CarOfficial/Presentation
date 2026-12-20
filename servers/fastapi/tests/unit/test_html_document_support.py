from pathlib import Path

from constants.documents import (
    HTML_EXTENSIONS,
    HTML_MIME_TYPES,
    TEXT_EXTENSIONS,
    UPLOAD_ACCEPTED_EXTENSIONS,
    UPLOAD_ACCEPTED_FILE_TYPES,
    UPLOAD_ACCEPTED_MIME_TYPES,
)
from services.documents_loader import (
    DocumentsLoader,
    _decode_html_bytes,
    _HTMLTextExtractor,
)


def _extract(html: str) -> str:
    parser = _HTMLTextExtractor()
    parser.feed(html)
    parser.close()
    parser._flush()
    return "\n".join(line for line in parser.lines if line.strip())


def test_html_extensions_are_uploadable():
    assert ".html" in HTML_EXTENSIONS and ".htm" in HTML_EXTENSIONS
    assert "text/html" in HTML_MIME_TYPES
    assert ".md" in TEXT_EXTENSIONS
    for extension in (".html", ".htm"):
        assert extension in UPLOAD_ACCEPTED_EXTENSIONS
        assert extension in UPLOAD_ACCEPTED_FILE_TYPES
    for mime in ("text/html", "application/xhtml+xml"):
        assert mime in UPLOAD_ACCEPTED_MIME_TYPES
        assert mime in UPLOAD_ACCEPTED_FILE_TYPES


def test_html_parser_keeps_structure_and_drops_scripts_and_styles():
    text = _extract(
        """
        <!doctype html>
        <html><head><title>t</title><style>.x{color:red}</style></head>
        <body>
          <h1>Sales report</h1>
          <p>Total sales <b>12</b> billion.</p>
          <ul><li>Growth 18%</li><li>Margin 22%</li></ul>
          <table>
            <thead><tr><th>Month</th><th>Sales</th></tr></thead>
            <tbody><tr><td>Farvardin</td><td>120</td></tr></tbody>
          </table>
          <script>var a = 1 < 2; console.log('secret')</script>
          <svg><text>vector-noise</text></svg>
          <p>End</p>
        </body></html>
        """
    )
    assert "# Sales report" in text
    assert "Total sales 12 billion." in text
    assert "- Growth 18%" in text
    assert "| Month | Sales |" in text
    assert "| --- | --- |" in text
    assert "| Farvardin | 120 |" in text
    assert "secret" not in text
    assert "color:red" not in text
    assert "vector-noise" not in text
    assert text.rstrip().endswith("End")


def test_html_parser_preserves_persian_text_and_pipe_tables():
    text = _extract(
        "<h2>گزارش سالانه</h2><p>فروش کل ۱۲ میلیارد تومان</p>"
        "<table><tr><th>ماه</th><th>فروش</th></tr>"
        "<tr><td>فروردین</td><td>۱۲۰</td></tr></table>"
    )
    assert "## گزارش سالانه" in text
    assert "فروش کل ۱۲ میلیارد تومان" in text
    assert "| ماه | فروش |" in text
    assert "| فروردین | ۱۲۰ |" in text


def test_html_parser_escapes_pipes_inside_cells():
    text = _extract("<table><tr><td>a | b</td><td>c</td></tr></table>")
    assert "a \\| b" in text


def test_decode_html_bytes_honours_meta_charset():
    persian = "گزارش فروش"
    raw = (
        '<html><head><meta charset="windows-1256"></head><body>'
        + persian
        + "</body></html>"
    ).encode("windows-1256")
    assert "گزارش فروش" in _decode_html_bytes(raw)


def test_load_html_reads_file_and_returns_clean_text(tmp_path: Path):
    path = tmp_path / "dashboard.html"
    path.write_text(
        "<html><body><h1>داشبورد فروش</h1>"
        "<p>رشد ۱۸ درصدی</p>"
        "<script>ignore()</script></body></html>",
        encoding="utf-8",
    )
    text = DocumentsLoader.load_html(str(path))
    assert "# داشبورد فروش" in text
    assert "رشد ۱۸ درصدی" in text
    assert "ignore()" not in text
