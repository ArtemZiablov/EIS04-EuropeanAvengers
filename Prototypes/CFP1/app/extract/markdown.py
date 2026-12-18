"""Markdown extraction: one unit per heading section."""
import re
from pathlib import Path

from app.extract.base import Extracted, RawUnit, clean

HEADING = re.compile(r"^(#{1,6})\s+(.*\S)\s*$")


def extract(path: Path) -> Extracted:
    out = Extracted()
    top: str | None = None
    title = "Introduction"
    buf: list[str] = []
    in_code = False

    def flush() -> None:
        text = clean("\n".join(buf))
        if text:
            out.units.append(RawUnit(label=f"Section: {title}", text=text, top_heading=top))
        buf.clear()

    for line in path.read_text(encoding="utf-8", errors="replace").splitlines():
        if line.lstrip().startswith("```"):
            in_code = not in_code
        m = None if in_code else HEADING.match(line)
        if m:
            flush()
            title = m.group(2)
            if len(m.group(1)) == 1:
                top = title
            buf.append(line)
        else:
            buf.append(line)
    flush()
    return out
