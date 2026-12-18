import pytest

from app.extract import markdown, pdf, pptx, text
from app.pipeline import chapters
from tests.make_fixtures import FIX


def test_pdf_units_and_blank_warning():
    ex = pdf.extract(FIX / "slides.pdf")
    assert [u.label for u in ex.units] == ["p. 1", "p. 2", "p. 3"]
    assert ex.warnings


def test_pdf_book_chapters_by_outline():
    ex = pdf.extract(FIX / "book.pdf")
    ch = chapters.split_chapters("pdf", "book.pdf", ex)
    assert [t for t, _ in ch] == ["Intro", "Middle", "End"]
    assert [len(u) for _, u in ch] == [15, 15, 15]


def test_pdf_short_is_one_chapter():
    ex = pdf.extract(FIX / "slides.pdf")
    assert len(chapters.split_chapters("pdf", "slides.pdf", ex)) == 1


def test_pptx_slides_with_notes():
    ex = pptx.extract(FIX / "deck.pptx")
    assert len(ex.units) == 3
    assert "Slide title 1" in ex.units[0].text and "Speaker note 1" in ex.units[0].text
    assert len(chapters.split_chapters("pptx", "deck.pptx", ex)) == 1


def test_markdown_top_level_chapters():
    ex = markdown.extract(FIX / "doc.md")
    ch = chapters.split_chapters("md", "doc.md", ex)
    assert [t for t, _ in ch] == ["doc", "One", "Two"]
    assert len(ch[1][1]) == 2


def test_markdown_without_h1_single_chapter():
    ex = markdown.extract(FIX / "nohead.md")
    assert len(chapters.split_chapters("md", "nohead.md", ex)) == 1


def test_text_units():
    ex = text.extract(FIX / "notes.txt")
    assert 3 <= len(ex.units) <= 10


def test_ppt_rejected():
    with pytest.raises(chapters.UnsupportedFile):
        chapters.kind_of("old.ppt")
