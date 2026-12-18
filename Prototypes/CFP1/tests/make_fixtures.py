"""Generate tiny sample files into tests/fixtures."""
from pathlib import Path

import fitz
from pptx import Presentation

FIX = Path(__file__).parent / "fixtures"


def make_all() -> None:
    FIX.mkdir(exist_ok=True)
    # PDF with outline, 45 pages (book rule), 3 chapters
    doc = fitz.open()
    for i in range(1, 46):
        page = doc.new_page()
        page.insert_text((72, 72), f"Page {i} text about networking topic number {i}. " * 3)
    doc.set_toc([[1, "Intro", 1], [2, "Sub", 2], [1, "Middle", 16], [1, "End", 31]])
    doc.save(FIX / "book.pdf")
    # Short PDF without outline, 1 blank page
    doc = fitz.open()
    for i in range(1, 4):
        doc.new_page().insert_text((72, 72), f"Slide-like page {i} with enough text to count as content.")
    doc.new_page()
    doc.save(FIX / "slides.pdf")
    # PPTX
    prs = Presentation()
    for i in range(1, 4):
        s = prs.slides.add_slide(prs.slide_layouts[1])
        s.shapes.title.text = f"Slide title {i}"
        s.placeholders[1].text = f"Bullet content {i}"
        s.notes_slide.notes_text_frame.text = f"Speaker note {i}"
    prs.save(FIX / "deck.pptx")
    (FIX / "doc.md").write_text("Preamble line.\n\n# One\ntext one\n## One.a\nsub text\n# Two\ntext two\n")
    (FIX / "nohead.md").write_text("just text\n\n## sub only\nmore\n")
    (FIX / "notes.txt").write_text("\n\n".join(f"Paragraph {i}. " + "word " * 100 for i in range(10)))


if __name__ == "__main__":
    make_all()
