"""Generate the bundled Modern RTL template from the Modern template."""

import json
import shutil
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "templates" / "modern"
TARGET = ROOT / "templates" / "modern-rtl"
FONT_URL = "/vendor/fonts/sans_serif/bnazanin/BNazanin-Regular.ttf"


def apply_rtl(value):
    if isinstance(value, list):
        for item in value:
            apply_rtl(item)
        return
    if not isinstance(value, dict):
        return

    if value.get("family") == "Montserrat":
        value["family"] = "B Nazanin"

    if value.get("type") in {"text", "text-list"}:
        alignment = value.get("alignment")
        if isinstance(alignment, dict) and alignment.get("horizontal") in {
            "left",
            None,
        }:
            alignment["horizontal"] = "right"

    if value.get("type") == "table":
        for cell in value.get("columns") or []:
            if isinstance(cell, dict):
                cell["alignment"] = "right"
        for row in value.get("rows") or []:
            for cell in row or []:
                if isinstance(cell, dict):
                    cell["alignment"] = "right"

    for child in value.values():
        apply_rtl(child)


def main():
    template = json.loads((SOURCE / "template.json").read_text(encoding="utf-8"))
    template["id"] = "modern-rtl"
    template["name"] = "Modern RTL"
    template["description"] = (
        "Modern right-to-left layout for Persian decks: B Nazanin font, "
        "right-aligned text and bullets on the right."
    )
    template["fonts"] = {"B Nazanin": FONT_URL}
    theme = template.setdefault("theme", {})
    theme.setdefault("fonts", {})["textFont"] = {
        "name": "B Nazanin",
        "url": FONT_URL,
    }

    apply_rtl(template)

    TARGET.mkdir(parents=True, exist_ok=True)
    (TARGET / "static").mkdir(parents=True, exist_ok=True)
    shutil.copy2(SOURCE / "static" / "thumbnail.png", TARGET / "static" / "thumbnail.png")
    (TARGET / "template.json").write_text(
        json.dumps(template, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )
    print(f"Wrote {TARGET / 'template.json'}")


if __name__ == "__main__":
    main()
