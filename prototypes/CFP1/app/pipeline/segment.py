"""LLM step: chapter units -> contiguous topics, validated in code."""
import logging
import re
from dataclasses import dataclass

from app import llm, prompts
from app.models import SegResponse

log = logging.getLogger("segment")

WINDOW = 30
OVERLAP = 5
PREVIEW_CHARS = 400
FALLBACK_WINDOW = 8


@dataclass
class Unit:
    ref: str
    label: str
    text: str


@dataclass
class Span:
    title: str
    start: int  # index into the chapter's unit list (inclusive)
    end: int    # inclusive
    content: bool = True  # False: intro/admin units, kept for coverage but no topic


def _norm(ref: str) -> str:
    """Models often echo refs as '[F1-U2]' or 'F1-U2:'; extract the bare ref."""
    m = re.search(r"F\d+-U\d+", ref)
    return m.group(0) if m else ref.strip()


def validate(resp: SegResponse, refs: list[str]) -> list[tuple[str, int, int, bool]]:
    """Check refs/ranges, fill gaps. Raises ValueError if the output is unusable."""
    idx = {r: i for i, r in enumerate(refs)}
    items = []
    for t in resp.topics:
        start, end = _norm(t.start_ref), _norm(t.end_ref)
        if start not in idx or end not in idx:
            raise ValueError(f"unknown ref in {t.start_ref}..{t.end_ref}")
        s, e = idx[start], idx[end]
        if s > e:
            raise ValueError("start after end")
        items.append((t.title.strip() or "Untitled", s, e, t.is_content))
    if not items:
        raise ValueError("no topics")
    items.sort(key=lambda x: x[1])
    clipped = [items[0]]
    for title, s, e, c in items[1:]:  # models often overlap by a unit: clip instead of rejecting
        s = max(s, clipped[-1][2] + 1)
        if s <= e:
            clipped.append((title, s, e, c))
    items = clipped
    out = []
    for i, (title, s, e, c) in enumerate(items):
        s = 0 if i == 0 else s
        e = len(refs) - 1 if i == len(items) - 1 else items[i + 1][1] - 1
        out.append((title, s, e, c))
    return out


def to_spans(items: list[tuple[str, int, int, bool]]) -> list[Span]:
    """Keep non-content ranges as content=False spans. If nothing is content, treat all as content."""
    everything = not any(c for *_, c in items)
    return [Span(t, s, e, c or everything) for t, s, e, c in items]


def fallback(units: list[Unit]) -> list[Span]:
    spans = []
    for s in range(0, len(units), FALLBACK_WINDOW):
        first = units[s].text.strip().splitlines()[0][:60] if units[s].text.strip() else units[s].label
        spans.append(Span(first, s, min(s + FALLBACK_WINDOW, len(units)) - 1))
    return spans


def _render(units: list[Unit]) -> str:
    return "\n".join(f"[{u.ref}] ({u.label}) {' '.join(u.text.split())[:PREVIEW_CHARS]}" for u in units)


def _segment_window(chapter: str, units: list[Unit]) -> list[Span]:
    refs = [u.ref for u in units]
    last: Exception | None = None
    for _ in range(2):
        try:
            resp = llm.chat_json(prompts.SEGMENT_SYSTEM,
                                 prompts.SEGMENT_USER.format(chapter=chapter, units=_render(units)),
                                 SegResponse, max_tokens=800)
            return to_spans(validate(resp, refs))
        except (ValueError, llm.LLMError) as e:
            last = e
            log.warning("segmentation retry (%s): %s", chapter, e)
    raise ValueError(str(last))


def segment_chapter(chapter: str, units: list[Unit]) -> list[Span]:
    """Return contiguous spans covering all units. Falls back to fixed windows on failure."""
    if not units:
        return []
    try:
        if len(units) <= WINDOW:
            return _segment_window(chapter, units)
        merged: list[Span] = []
        covered = -1
        start = 0
        while start < len(units) and covered < len(units) - 1:
            win = units[start:start + WINDOW]
            for sp in _segment_window(chapter, win):
                s, e = sp.start + start, sp.end + start
                if e <= covered:
                    continue
                s = max(s, covered + 1)
                merged.append(Span(sp.title, s, e, sp.content))
                covered = e
            start += WINDOW - OVERLAP
        return merged
    except (ValueError, llm.LLMError) as e:
        log.warning("segmentation fallback for %s: %s", chapter, e)
        return fallback(units)
