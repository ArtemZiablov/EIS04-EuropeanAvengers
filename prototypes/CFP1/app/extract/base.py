"""Shared types for extractors."""
import re
from dataclasses import dataclass, field


@dataclass
class RawUnit:
    label: str            # "Slide 14", "p. 37", "Section: Intro"
    text: str
    page: int | None = None      # PDF page number (1-based)
    top_heading: str | None = None   # Markdown: title of enclosing top-level heading


@dataclass
class Extracted:
    units: list[RawUnit] = field(default_factory=list)
    toc: list[tuple[int, str, int]] = field(default_factory=list)  # (level, title, page)
    warnings: list[str] = field(default_factory=list)
    n_pages: int = 0  # PDF page count


def clean(text: str) -> str:
    text = text.replace("\x00", "").replace("\r\n", "\n")
    text = re.sub(r"[ \t]+", " ", text)
    text = re.sub(r"\n{3,}", "\n\n", text)
    return text.strip()
