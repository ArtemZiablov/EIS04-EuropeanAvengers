"""PDF extraction with PyMuPDF: one unit per page + outline."""
from pathlib import Path

import fitz

from app.extract.base import Extracted, RawUnit, clean

MIN_CHARS = 30


def extract(path: Path) -> Extracted:
    out = Extracted()
    with fitz.open(path) as doc:
        out.toc = [(lvl, title.strip(), page) for lvl, title, page in doc.get_toc() if page >= 1]
        out.n_pages = len(doc)
        empty = 0
        for i, page in enumerate(doc, start=1):
            text = clean(page.get_text())
            if len(text) < MIN_CHARS:
                empty += 1
                continue
            out.units.append(RawUnit(label=f"p. {i}", text=text, page=i))
        if empty:
            out.warnings.append(f"{path.name}: {empty} page(s) with almost no text (scanned? no OCR) were skipped")
    return out
