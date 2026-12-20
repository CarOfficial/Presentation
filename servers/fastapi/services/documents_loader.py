import asyncio
import json
import logging
import os
import re
import tempfile
from html.parser import HTMLParser
from pathlib import Path
from typing import Any, List, Optional, Tuple

import pdfplumber
from fastapi import HTTPException

from constants.documents import (
    HTML_EXTENSIONS,
    IMAGE_EXTENSIONS,
    OFFICE_EXTENSIONS,
    PDF_EXTENSIONS,
    TEXT_EXTENSIONS,
)
from services.document_conversion_service import (
    DocumentConversionError,
    DocumentConversionService,
)
from services.liteparse_service import LiteParseError, LiteParseService
from services.office_document_service import (
    OfficeDocumentError,
    extract_office_document_text,
)
from services.temp_file_service import TEMP_FILE_SERVICE
from utils.ocr_language import presentation_language_to_ocr_code

# Optional fallback converter (primarily useful on Windows)
try:
    from services.lightweight_document_service import DocumentService as DocumentServiceCls
except Exception:
    DocumentServiceCls = None

LOGGER = logging.getLogger(__name__)


class _HTMLTextExtractor(HTMLParser):
    """Dependency-free HTML -> readable text/Markdown converter.

    Keeps headings, list items and tables (as pipe tables, so the model can
    reuse real numbers) while dropping scripts, styles and embedded SVG.
    """

    SKIP_TAGS = {
        "script", "style", "noscript", "template", "svg", "head",
        "iframe", "object", "canvas",
    }
    HEADING_TAGS = {"h1": 1, "h2": 2, "h3": 3, "h4": 4, "h5": 5, "h6": 6}
    BLOCK_TAGS = {
        "p", "div", "section", "article", "header", "footer", "main",
        "aside", "nav", "blockquote", "pre", "ul", "ol", "dl", "dt", "dd",
        "figure", "figcaption", "form", "fieldset",
    }

    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.lines: List[str] = []
        self._buf: List[str] = []
        self._cell: List[str] = []
        self._row: List[str] = []
        self._rows: List[List[str]] = []
        self._table_depth = 0
        self._in_cell = False
        self._skip_depth = 0
        self._heading_level = 0
        self._in_pre = False

    def _flush(self) -> None:
        if self._table_depth:
            return
        raw = "".join(self._buf)
        if self._in_pre:
            text = raw.rstrip()
        else:
            text = re.sub(r"\s+", " ", raw).strip()
        if text:
            self.lines.append(text)
        self._buf = []

    def _emit_table(self) -> None:
        rows = [row for row in self._rows if any(cell for cell in row)]
        self._rows = []
        if not rows:
            return
        width = max(len(row) for row in rows)
        normalized = [row + [""] * (width - len(row)) for row in rows]
        out = [
            "| " + " | ".join(normalized[0]) + " |",
            "| " + " | ".join(["---"] * width) + " |",
        ]
        for row in normalized[1:]:
            out.append("| " + " | ".join(row) + " |")
        self.lines.append("\n".join(out))

    def handle_starttag(self, tag: str, attrs) -> None:  # type: ignore[override]
        tag = tag.lower()
        if tag in self.SKIP_TAGS:
            self._skip_depth += 1
            return
        if self._skip_depth:
            return
        if self._table_depth:
            if tag == "table":
                self._table_depth += 1
            elif tag == "tr" and self._table_depth == 1:
                self._row = []
            elif tag in ("td", "th") and self._table_depth == 1:
                self._in_cell = True
                self._cell = []
            elif tag == "br" and self._in_cell:
                self._cell.append(" ")
            return
        if tag == "table":
            self._flush()
            self._table_depth = 1
            self._rows = []
            self._row = []
            return
        if tag in self.HEADING_TAGS:
            self._flush()
            self._heading_level = self.HEADING_TAGS[tag]
            return
        if tag == "li":
            self._flush()
            self._buf.append("- ")
            return
        if tag == "br":
            self._flush()
            return
        if tag == "hr":
            self._flush()
            self.lines.append("---")
            return
        if tag == "pre":
            self._flush()
            self._in_pre = True
            return
        if tag == "img":
            alt = dict(attrs).get("alt")
            if alt and alt.strip():
                self._buf.append(f" {alt.strip()} ")
            return
        if tag in self.BLOCK_TAGS:
            self._flush()

    def handle_startendtag(self, tag: str, attrs) -> None:  # type: ignore[override]
        self.handle_starttag(tag, attrs)
        if tag.lower() not in {
            "br", "hr", "img", "meta", "link", "input", "source", "area",
            "base", "col", "embed", "param", "track", "wbr",
        }:
            self.handle_endtag(tag)

    def handle_endtag(self, tag: str) -> None:  # type: ignore[override]
        tag = tag.lower()
        if tag in self.SKIP_TAGS:
            if self._skip_depth:
                self._skip_depth -= 1
            return
        if self._skip_depth:
            return
        if self._table_depth:
            if self._table_depth > 1:
                if tag == "table":
                    self._table_depth -= 1
                return
            if tag in ("td", "th"):
                cell = re.sub(r"\s+", " ", "".join(self._cell)).strip()
                self._row.append(cell.replace("|", "\\|"))
                self._cell = []
                self._in_cell = False
            elif tag == "tr":
                if self._row:
                    self._rows.append(self._row)
                self._row = []
            elif tag == "table":
                self._table_depth = 0
                self._in_cell = False
                self._emit_table()
            return
        if tag in self.HEADING_TAGS and self._heading_level:
            text = re.sub(r"\s+", " ", "".join(self._buf)).strip()
            if text:
                self.lines.append("#" * self._heading_level + " " + text)
            self._buf = []
            self._heading_level = 0
            return
        if tag == "pre":
            self._flush()
            self._in_pre = False
            return
        if tag in self.BLOCK_TAGS or tag == "li":
            self._flush()

    def handle_data(self, data: str) -> None:  # type: ignore[override]
        if self._skip_depth:
            return
        if self._table_depth:
            if self._in_cell:
                self._cell.append(data)
            return
        if self._in_pre:
            self._buf.append(data)
        else:
            self._buf.append(re.sub(r"\s+", " ", data))


def _decode_html_bytes(raw: bytes) -> str:
    """Decode HTML bytes using BOM / <meta charset> hints, falling back to UTF-8."""
    if raw.startswith(b"\xef\xbb\xbf"):
        return raw.decode("utf-8-sig", errors="replace")
    if raw.startswith((b"\xff\xfe", b"\xfe\xff")):
        return raw.decode("utf-16", errors="replace")
    match = re.search(rb"charset\s*=\s*[\"']?\s*([A-Za-z0-9_\-]+)", raw[:8192], re.I)
    candidates: List[str] = []
    if match:
        try:
            candidates.append(match.group(1).decode("ascii").lower())
        except UnicodeDecodeError:
            pass
    candidates.append("utf-8")
    for encoding in candidates:
        try:
            return raw.decode(encoding, errors="replace")
        except LookupError:
            continue
    return raw.decode("utf-8", errors="replace")


def _unwrap_liteparse_json_line_if_stored(text: str) -> str:
    """If the whole JSON line from the LiteParse runner was stored as the document, keep only the text field."""
    if not text:
        return text
    s = text.lstrip()
    if not s.startswith("{"):
        return text
    try:
        payload = json.loads(s)
    except (json.JSONDecodeError, TypeError, ValueError):
        return text
    if not isinstance(payload, dict):
        return text
    if (
        payload.get("ok") is True
        and "filePath" in payload
        and isinstance(payload.get("text"), str)
    ):
        return payload["text"]
    return text


_RE_TEXT_KEY = re.compile(r'"text"\s*:\s*"')


def _json_unescape_quoted_value(s: str, content_start: int) -> str:
    """
    Unescape a JSON string value. `content_start` is the index of the first character
    *inside* the value (immediately after the opening quote of the "text" field).
    If the closing quote is missing (truncated), returns the unescaped rest of the string.
    """
    out: list[str] = []
    i = content_start
    n = len(s)
    while i < n:
        c = s[i]
        if c == "\\" and i + 1 < n:
            e = s[i + 1]
            if e in '"\\':
                out.append(e)
                i += 2
            elif e == "/":
                out.append("/")
                i += 2
            elif e == "b":
                out.append("\b")
                i += 2
            elif e == "f":
                out.append("\f")
                i += 2
            elif e == "n":
                out.append("\n")
                i += 2
            elif e == "r":
                out.append("\r")
                i += 2
            elif e == "t":
                out.append("\t")
                i += 2
            elif e == "u" and i + 5 < n:
                try:
                    out.append(chr(int(s[i + 2 : i + 6], 16)))
                except (ValueError, OverflowError):
                    out.append(s[i : i + 6])
                i += 6
            else:
                out.append(e)
                i += 2
        elif c == '"':
            return "".join(out)
        else:
            out.append(c)
            i += 1
    return "".join(out)


def _try_extract_liteparse_text_value_from_malformed_json(s: str) -> Optional[str]:
    """
    When json.loads failed (e.g. truncated or corrupt), find the "text" field value
    in a LiteParse-shaped object and return only the unescaped string body.
    """
    if not s.startswith("{"):
        return None
    head = s[:10000] if len(s) > 10000 else s
    if not ("ok" in head and "filePath" in head):
        return None
    m = _RE_TEXT_KEY.search(s)
    if not m:
        return None
    return _json_unescape_quoted_value(s, m.end())


def _clean_extracted_one_pass(t: str) -> str:
    for _ in range(3):
        nxt = _unwrap_liteparse_json_line_if_stored(t)
        if nxt == t:
            break
        t = nxt
    s = t.lstrip()
    if s.startswith("{"):
        m = _try_extract_liteparse_text_value_from_malformed_json(s)
        if m is not None:
            return m
    return t


def clean_extracted_document_text(text: str) -> str:
    """
    Return only the document body: strip LiteParse JSON wrappers, then drop any
    leading payload before the "text" value (handles truncated/invalid JSON).
    Multiple passes in case the inner body is again JSON-shaped.
    """
    if not text:
        return text
    t = text
    for _ in range(4):
        nxt = _clean_extracted_one_pass(t)
        if nxt == t:
            return t
        t = nxt
    return t


class DocumentsLoader:
    DECOMPOSE_TIMEOUT_SECONDS = 600

    def __init__(
        self,
        file_paths: List[str],
        presentation_language: Optional[str] = None,
    ):
        self._file_paths = TEMP_FILE_SERVICE.resolve_existing_temp_paths(file_paths)
        self._ocr_language = presentation_language_to_ocr_code(presentation_language)
        self.liteparse_service = LiteParseService(
            timeout_seconds=self.DECOMPOSE_TIMEOUT_SECONDS
        )
        self.document_conversion_service = DocumentConversionService()
        self.document_service: Any = (
            DocumentServiceCls() if DocumentServiceCls is not None else None
        )

        self._documents: List[str] = []
        self._images: List[List[str]] = []

    @property
    def documents(self):
        return self._documents

    @property
    def images(self):
        return self._images

    async def load_documents(
        self,
        temp_dir: Optional[str] = None,
        load_text: bool = True,
        load_images: bool = False,
    ):
        """If load_images is True, temp_dir must be provided"""

        documents: List[str] = []
        images: List[List[str]] = []

        for file_path in self._file_paths:
            if not os.path.exists(file_path):
                raise HTTPException(
                    status_code=404, detail=f"File {file_path} not found"
                )

            document = ""
            imgs: List[str] = []

            extension = Path(file_path).suffix.lower()
            LOGGER.info(
                "[DocumentsLoader] Processing file=%s extension=%s",
                file_path,
                extension,
            )

            if extension in PDF_EXTENSIONS:
                document, imgs = await self.load_pdf(
                    file_path, load_text, load_images, temp_dir
                )
            elif extension in TEXT_EXTENSIONS:
                document = await self.load_text(file_path)
            elif extension in HTML_EXTENSIONS:
                document = await asyncio.to_thread(self.load_html, file_path)
            elif extension in OFFICE_EXTENSIONS:
                document = await asyncio.to_thread(
                    self.load_office_document,
                    file_path,
                )
            elif extension in IMAGE_EXTENSIONS:
                document = await asyncio.to_thread(
                    self.load_image,
                    file_path,
                    temp_dir,
                )
            else:
                document = await asyncio.to_thread(self._parse_with_liteparse, file_path)

            document = clean_extracted_document_text(document)
            documents.append(document)
            images.append(imgs)

        self._documents = documents
        self._images = images

    @staticmethod
    def _fix_lam_alef_order(chars: List[str], boxes: List[Tuple[float, float, float, float]]) -> None:
        """Rewrite reversed lam-alef ligatures using glyph geometry.

        Many Persian/Arabic fonts use one glyph for the lam-alef ligature. Some
        PDF generators map that glyph to logical "lam, alef" while pdfium emits
        the two code points as "alef, lam" ("خالصه" instead of "خلاصه"). In RTL
        text the lam is visually to the right of the alef for the ligature,
        while separate alef+lam letters always have the lam on the left. The
        character boxes let us flip only the ligature cases without touching
        genuine "ال" sequences such as "حال" or "سال".
        """
        import unicodedata

        n = len(chars)
        i = 0
        while i < n - 1:
            if chars[i] == "\u0627" and chars[i + 1] == "\u0644":
                a, l = boxes[i], boxes[i + 1]
                a_cx = (a[0] + a[2]) / 2.0
                l_cx = (l[0] + l[2]) / 2.0
                if l_cx > a_cx:
                    chars[i], chars[i + 1] = "\u0644", "\u0627"
                    # A haraka attached to the alef was emitted before the
                    # ligature ("مثًال"): move it after the alef ("مثلاً").
                    if i > 0 and chars[i - 1] and unicodedata.combining(chars[i - 1]):
                        chars[i - 1], chars[i], chars[i + 1] = chars[i], chars[i + 1], chars[i - 1]
                        i += 3
                        continue
                    i += 2
                    continue
            i += 1

    @staticmethod
    def _fix_ltr_token_order(
        text: str, boxes: List[Tuple[float, float, float, float]]
    ) -> str:
        """Restore left-to-right order of Latin/digit tokens in RTL text.

        pdfium may emit LTR tokens/chunks in visual right-to-left order inside
        RTL lines (e.g. "js.Vue" instead of "Vue.js", "3S" instead of "S3", or
        "Replica Read" instead of "Read Replica"). Group same-line LTR tokens,
        order the characters of each token left-to-right and order tokens of
        the same LTR phrase by their horizontal position.
        """
        allowed = set(
            "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789._+#/&@:-"
        )
        n = len(text)
        tokens = []
        i = 0
        while i < n:
            if text[i] in allowed:
                j = i
                while j < n and text[j] in allowed:
                    j += 1
                tokens.append((i, j))
                i = j
            else:
                i += 1
        if not tokens:
            return text

        def center_x(box):
            return (box[0] + box[2]) / 2.0

        # The glyph bottom sits on the text baseline, which stays aligned even
        # for punctuation such as "." whose top/box is much smaller.
        def same_line(indices, tol=3.0):
            ys = [boxes[k][1] for k in indices]
            return max(ys) - min(ys) <= tol

        info = []
        for start, end in tokens:
            idxs = list(range(start, end))
            if len(idxs) > 1 and same_line(idxs):
                chars = sorted(idxs, key=lambda k: center_x(boxes[k]))
                new_text = "".join(text[k] for k in chars)
            else:
                chars = idxs
                new_text = text[start:end]
            info.append(
                {
                    "start": start,
                    "end": end,
                    "text": new_text,
                    "cx": sum(center_x(boxes[k]) for k in idxs) / len(idxs),
                    "left": min(boxes[k][0] for k in idxs),
                    "right": max(boxes[k][2] for k in idxs),
                    "y": sum(boxes[k][1] for k in idxs) / len(idxs),
                    "h": max(boxes[k][3] - boxes[k][1] for k in idxs),
                }
            )

        def joinable(t1, t2):
            gap = text[t1["end"]:t2["start"]]
            if not gap or len(gap) > 3 or gap.strip():
                return False
            if abs(t1["y"] - t2["y"]) > 3.0:
                return False
            gap_px = max(t1["left"], t2["left"]) - min(t1["right"], t2["right"])
            if gap_px > max(6.0, 0.9 * min(t1["h"], t2["h"])):
                return False
            space_boxes = boxes[t1["end"]:t2["start"]]
            sx = sum(center_x(b) for b in space_boxes) / len(space_boxes)
            lo = min(t1["left"], t2["left"]) - 2.0
            hi = max(t1["right"], t2["right"]) + 2.0
            return lo <= sx <= hi

        pieces = []
        cursor = 0
        k = 0
        count = len(info)
        while k < count:
            run = [k]
            while k + 1 < count and joinable(info[k], info[k + 1]):
                k += 1
                run.append(k)
            first = info[run[0]]
            last = info[run[-1]]
            pieces.append(text[cursor:first["start"]])
            ordered = sorted(run, key=lambda idx: info[idx]["cx"])
            pieces.append(" ".join(info[idx]["text"] for idx in ordered))
            cursor = last["end"]
            k += 1
        pieces.append(text[cursor:])
        return "".join(pieces)

    @staticmethod
    def _fix_mirrored_brackets(text: str) -> str:
        """Un-mirror parentheses/brackets in RTL lines.

        Persian PDF generators often draw mirrored parenthesis glyphs so they
        look right in RTL. Extraction then yields ")" where "(" belongs (and
        sometimes ")" for both ends, e.g. ")SSR )"). Per line, walk the bracket
        stream: a closing-type glyph at depth zero must be an opening bracket,
        and an opening-type glyph at depth > 0 must be a closing bracket. If a
        line does not balance, it is left untouched.
        """
        openers = {"(": ")", "[": "]", "{": "}"}
        closers = {")": "(", "]": "[", "}": "{"}

        def fix_line(line: str) -> str:
            if not any("\u0600" <= ch <= "\u06FF" for ch in line):
                return line
            if not any(ch in "()[]{}" for ch in line):
                return line
            depth = {"(": 0, "[": 0, "{": 0}
            out = []
            for ch in line:
                if ch in openers:
                    if depth[ch] == 0:
                        out.append(ch)
                        depth[ch] += 1
                    else:
                        out.append(openers[ch])
                        depth[ch] -= 1
                elif ch in closers:
                    kind = closers[ch]
                    if depth[kind] == 0:
                        out.append(kind)
                        depth[kind] += 1
                    else:
                        out.append(ch)
                        depth[kind] -= 1
                else:
                    out.append(ch)
            if any(depth.values()):
                return line
            fixed = "".join(out)
            # In RTL reading order the closing bracket comes before the space
            # that follows it, but extraction may emit ")Word" as " )Word".
            fixed = re.sub(r" ([\)\]\}])(?=[\u0600-\u06FF])", r"\1 ", fixed)
            return fixed

        return "\n".join(fix_line(line) for line in text.split("\n"))

    @staticmethod
    def _extract_pdf_text_pypdfium(file_path: str) -> str:
        """Extract PDF text in logical reading order (important for Persian/Arabic).

        pdfplumber/LiteParse return glyphs in visual order with Arabic presentation
        forms for many RTL PDFs, which turns the text the LLM sees into gibberish.
        pdfium exposes the text layer in logical order, so it is the primary
        text extractor for PDFs with an embedded text layer; still, ligatures,
        LTR tokens and parentheses need geometry-aware cleanup for RTL layouts.
        """
        try:
            import pypdfium2 as pdfium
        except Exception:
            return ""

        document = None
        try:
            document = pdfium.PdfDocument(file_path)
            pages: List[str] = []
            for index in range(len(document)):
                page = document[index]
                text_page = None
                try:
                    text_page = page.get_textpage()
                    page_text = text_page.get_text_range() or ""
                    boxes = None
                    try:
                        count = text_page.count_chars()
                        if count == len(page_text) and count > 0:
                            raw_boxes = [text_page.get_charbox(i) for i in range(count)]
                            boxes = [
                                (float(b[0]), float(b[1]), float(b[2]), float(b[3]))
                                for b in raw_boxes
                            ]
                    except Exception:
                        boxes = None
                    if boxes:
                        chars = list(page_text)
                        DocumentsLoader._fix_lam_alef_order(chars, boxes)
                        page_text = "".join(chars)
                        page_text = DocumentsLoader._fix_ltr_token_order(page_text, boxes)
                finally:
                    if text_page is not None:
                        text_page.close()
                    page.close()
                page_text = page_text.replace("\r\n", "\n").replace("\r", "\n")
                page_text = DocumentsLoader._fix_mirrored_brackets(page_text).strip()
                if page_text:
                    pages.append(page_text)
            return "\n\n".join(pages)
        except Exception as exc:  # pragma: no cover - fall back to LiteParse
            LOGGER.warning(
                "[DocumentsLoader] pypdfium2 extraction failed file=%s error=%s",
                file_path,
                exc,
            )
            return ""
        finally:
            if document is not None:
                try:
                    document.close()
                except Exception:
                    pass

    @staticmethod
    def _normalize_rtl_text(text: str) -> str:
        """Normalize Arabic presentation forms so the LLM receives standard letters."""
        if not text:
            return text
        has_presentation_forms = any(
            0xFB50 <= ord(char) <= 0xFDFF or 0xFE70 <= ord(char) <= 0xFEFF
            for char in text
        )
        if not has_presentation_forms:
            return text
        import unicodedata

        return unicodedata.normalize("NFKC", text)

    async def load_pdf(
        self,
        file_path: str,
        load_text: bool,
        load_images: bool,
        temp_dir: Optional[str] = None,
    ) -> Tuple[str, List[str]]:
        image_paths: List[str] = []
        document: str = ""

        if load_text:
            # Prefer pdfium's logical-order text layer for RTL documents.
            # If the PDF is scanned/image-only (too little text), fall back to
            # LiteParse which can run OCR on rendered pages.
            document = await asyncio.to_thread(
                self._extract_pdf_text_pypdfium, file_path
            )
            document = self._normalize_rtl_text(document).strip()
            if len(document) < 50:
                is_scanned = await asyncio.to_thread(self._is_scanned_pdf, file_path)
                dpi = 300 if is_scanned else None
                document = await asyncio.to_thread(
                    self._parse_with_liteparse, file_path, dpi
                )
                document = self._normalize_rtl_text(document)

        if load_images:
            if temp_dir is None:
                raise HTTPException(
                    status_code=400,
                    detail="temp_dir is required when load_images is true",
                )
            image_paths = await self.get_page_images_from_pdf_async(file_path, temp_dir)

        return document, image_paths

    @staticmethod
    def _is_scanned_pdf(file_path: str, sample_pages: int = 5, threshold: int = 50) -> bool:
        """Check if a PDF is scanned (image-only) by sampling pages for text content."""
        try:
            with pdfplumber.open(file_path) as pdf:
                total_chars = 0
                for i, page in enumerate(pdf.pages[:sample_pages]):
                    text = page.extract_text() or ""
                    total_chars += len(text.strip())
                return total_chars < threshold
        except Exception:
            return False

    async def load_text(self, file_path: str) -> str:
        def _read() -> str:
            raw = Path(file_path).read_bytes()
            try:
                return raw.decode("utf-8-sig")
            except UnicodeDecodeError:
                return raw.decode("utf-8", errors="replace")

        return await asyncio.to_thread(_read)

    @staticmethod
    def load_html(file_path: str) -> str:
        raw = Path(file_path).read_bytes()
        html = _decode_html_bytes(raw)
        parser = _HTMLTextExtractor()
        try:
            parser.feed(html)
            parser.close()
        except Exception:  # pragma: no cover - malformed markup should not fail upload
            LOGGER.warning("[DocumentsLoader] HTML parse issue file=%s", file_path, exc_info=True)
        parser._flush()
        return "\n".join(line for line in parser.lines if line.strip())

    @staticmethod
    def load_office_document(file_path: str) -> str:
        try:
            return extract_office_document_text(file_path)
        except OfficeDocumentError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc

    def load_image(self, file_path: str, temp_dir: Optional[str] = None) -> str:
        if temp_dir:
            converted_path = self.document_conversion_service.convert_image_to_png(
                file_path,
                temp_dir,
                timeout_seconds=self.DECOMPOSE_TIMEOUT_SECONDS,
            )
            return self._parse_with_liteparse(converted_path, dpi=300)

        with tempfile.TemporaryDirectory(prefix="image-convert-") as conversion_dir:
            converted_path = self.document_conversion_service.convert_image_to_png(
                file_path,
                conversion_dir,
                timeout_seconds=self.DECOMPOSE_TIMEOUT_SECONDS,
            )
            return self._parse_with_liteparse(converted_path, dpi=300)

    def _parse_with_liteparse(self, file_path: str, dpi: int = None) -> str:
        try:
            LOGGER.info("[DocumentsLoader] LiteParse start file=%s", file_path)
            return self.liteparse_service.parse_to_markdown(
                file_path,
                ocr_enabled=True,
                ocr_language=self._ocr_language,
                dpi=dpi,
            )
        except (LiteParseError, DocumentConversionError, OfficeDocumentError) as exc:
            LOGGER.warning(
                "[DocumentsLoader] Primary parse failed file=%s error=%s",
                file_path,
                exc,
            )
            if self.document_service is not None:
                try:
                    LOGGER.info("[DocumentsLoader] Trying fallback parser file=%s", file_path)
                    return self.document_service.parse_to_markdown(file_path)
                except Exception:
                    LOGGER.exception(
                        "[DocumentsLoader] Fallback parser failed file=%s",
                        file_path,
                    )
                    pass
            raise HTTPException(
                status_code=500,
                detail=f"Failed to parse document {os.path.basename(file_path)}: {exc}",
            ) from exc

    @classmethod
    def get_page_images_from_pdf(cls, file_path: str, temp_dir: str) -> List[str]:
        with pdfplumber.open(file_path) as pdf:
            images = []
            for page in pdf.pages:
                img = page.to_image(resolution=150)
                image_path = os.path.join(temp_dir, f"page_{page.page_number}.png")
                img.save(image_path)
                images.append(image_path)
            return images

    @classmethod
    async def get_page_images_from_pdf_async(cls, file_path: str, temp_dir: str):
        return await asyncio.to_thread(
            cls.get_page_images_from_pdf, file_path, temp_dir
        )
