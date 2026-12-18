"""Plain-text extraction: paragraphs grouped into ~1500-char units."""
import re
from pathlib import Path

from app.extract.base import Extracted, RawUnit, clean

TARGET = 1500


def extract(path: Path) -> Extracted:
    out = Extracted()
    paragraphs = [p for p in re.split(r"\n\s*\n", path.read_text(encoding="utf-8", errors="replace")) if p.strip()]
    buf: list[str] = []
    size = 0

    def flush() -> None:
        if buf:
            out.units.append(RawUnit(label=f"Part {len(out.units) + 1}", text=clean("\n\n".join(buf))))
            buf.clear()

    for p in paragraphs:
        if size and size + len(p) > TARGET:
            flush()
            size = 0
        buf.append(p)
        size += len(p)
    flush()
    return out
