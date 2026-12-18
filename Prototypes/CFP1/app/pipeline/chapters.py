"""Files -> chapters -> units (rules from CLAUDE.md section 3), plus persistence."""
import sqlite3
from pathlib import Path

from app.extract import markdown, pdf, pptx, text
from app.extract.base import Extracted, RawUnit

EXTRACTORS = {"pdf": pdf.extract, "pptx": pptx.extract, "md": markdown.extract, "txt": text.extract}
KINDS = {".pdf": "pdf", ".pptx": "pptx", ".md": "md", ".markdown": "md", ".txt": "txt"}
BOOK_MIN_PAGES = 40


class UnsupportedFile(ValueError):
    pass


def kind_of(filename: str) -> str:
    suffix = Path(filename).suffix.lower()
    if suffix == ".ppt":
        raise UnsupportedFile(f"{filename}: old .ppt is not supported; save as .pptx or PDF.")
    if suffix not in KINDS:
        raise UnsupportedFile(f"{filename}: unsupported file type (use pdf, pptx, md, txt).")
    return KINDS[suffix]


def split_chapters(kind: str, filename: str, ex: Extracted) -> list[tuple[str, list[RawUnit]]]:
    """Group a file's units into chapters."""
    stem = Path(filename).stem
    if not ex.units:
        return []
    if kind == "pdf" and ex.toc and ex.n_pages > BOOK_MIN_PAGES:
        entries = [(title, page) for lvl, title, page in ex.toc if lvl == 1]
        if entries:
            return _pdf_book_chapters(stem, entries, ex.units)
    if kind == "md":
        return _md_chapters(stem, ex.units)
    return [(stem, ex.units)]


def _pdf_book_chapters(stem: str, entries: list[tuple[str, int]], units: list[RawUnit]) -> list[tuple[str, list[RawUnit]]]:
    entries = sorted(entries, key=lambda e: e[1])
    groups: list[tuple[str, list[RawUnit]]] = []
    front = [u for u in units if u.page < entries[0][1]]
    if front:
        groups.append((f"{stem} (front matter)", front))
    for i, (title, start) in enumerate(entries):
        end = entries[i + 1][1] if i + 1 < len(entries) else 10**9
        us = [u for u in units if start <= u.page < end]
        if us:
            groups.append((title, us))
    return groups


def _md_chapters(stem: str, units: list[RawUnit]) -> list[tuple[str, list[RawUnit]]]:
    if not any(u.top_heading for u in units):
        return [(stem, units)]
    groups: list[tuple[str, list[RawUnit]]] = []
    for u in units:
        title = u.top_heading or stem
        if groups and groups[-1][0] == title:
            groups[-1][1].append(u)
        else:
            groups.append((title, [u]))
    return groups


def store_file(conn: sqlite3.Connection, pack_id: int, file_idx: int, filename: str, path: Path,
               chapter_offset: int) -> tuple[int, list[str]]:
    """Extract one file and insert file/chapters/units. Returns (chapters added, warnings)."""
    kind = kind_of(filename)
    ex = EXTRACTORS[kind](path)
    file_id = conn.execute("INSERT INTO files(pack_id, filename, kind) VALUES (?,?,?)",
                           (pack_id, filename, kind)).lastrowid
    warnings = list(ex.warnings)
    chapters = split_chapters(kind, filename, ex)
    if not chapters:
        warnings.append(f"{filename}: no text could be extracted")
    n = 1
    for idx, (title, units) in enumerate(chapters):
        ch_id = conn.execute("INSERT INTO chapters(pack_id, file_id, title, order_idx) VALUES (?,?,?,?)",
                             (pack_id, file_id, title, chapter_offset + idx)).lastrowid
        for u in units:
            conn.execute("INSERT INTO units(chapter_id, ref, label, text) VALUES (?,?,?,?)",
                         (ch_id, f"F{file_idx}-U{n}", u.label, u.text))
            n += 1
    conn.commit()
    return len(chapters), warnings
