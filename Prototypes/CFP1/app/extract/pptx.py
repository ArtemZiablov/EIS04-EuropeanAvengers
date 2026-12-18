"""PowerPoint extraction: one unit per slide (title, text, tables, notes)."""
from pathlib import Path

from pptx import Presentation

from app.extract.base import Extracted, RawUnit, clean


def _shape_text(shape) -> list[str]:
    parts: list[str] = []
    if shape.shape_type == 6:  # group
        for s in shape.shapes:
            parts += _shape_text(s)
    if shape.has_text_frame:
        parts.append(shape.text_frame.text)
    if getattr(shape, "has_table", False) and shape.has_table:
        for row in shape.table.rows:
            parts.append(" | ".join(c.text for c in row.cells))
    return parts


def extract(path: Path) -> Extracted:
    out = Extracted()
    prs = Presentation(str(path))
    for i, slide in enumerate(prs.slides, start=1):
        parts: list[str] = []
        if slide.shapes.title is not None and slide.shapes.title.has_text_frame:
            parts.append(slide.shapes.title.text_frame.text)
        for shape in slide.shapes:
            if shape == slide.shapes.title:
                continue
            parts += _shape_text(shape)
        if slide.has_notes_slide:
            notes = slide.notes_slide.notes_text_frame.text
            if notes.strip():
                parts.append("Notes: " + notes)
        text = clean("\n".join(p for p in parts if p.strip()))
        if text:
            out.units.append(RawUnit(label=f"Slide {i}", text=text))
    return out
