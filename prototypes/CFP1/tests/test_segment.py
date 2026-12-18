import pytest

from app.models import SegResponse, SegTopic
from app.pipeline import segment
from app.pipeline.segment import Unit

REFS = [f"F1-U{i}" for i in range(1, 11)]


def resp(*t):
    return SegResponse(topics=[SegTopic(title=a, start_ref=b, end_ref=c, **({"is_content": d} if d is not None else {}))
                               for a, b, c, d in t])


def test_gap_filling():
    r = resp(("A", "F1-U2", "F1-U4", None), ("B", "F1-U7", "F1-U8", None))
    out = segment.validate(r, REFS)
    assert [(s, e) for _, s, e, _ in out] == [(0, 5), (6, 9)]


def test_bracketed_refs_accepted():
    out = segment.validate(resp(("A", "[F1-U1]", "[F1-U10]", None)), REFS)
    assert [(s, e) for _, s, e, _ in out] == [(0, 9)]


def test_unknown_ref():
    with pytest.raises(ValueError):
        segment.validate(resp(("A", "F1-U1", "F9-U9", None)), REFS)


def test_overlap_is_clipped():
    out = segment.validate(resp(("A", "F1-U1", "F1-U5", None), ("B", "F1-U4", "F1-U9", None)), REFS)
    assert [(s, e) for _, s, e, _ in out] == [(0, 4), (5, 9)]


def test_fully_contained_range_dropped():
    out = segment.validate(resp(("A", "F1-U1", "F1-U8", None), ("B", "F1-U3", "F1-U5", None)), REFS)
    assert [t for t, *_ in out] == ["A"]


def test_non_content_excluded_but_covered():
    r = resp(("Agenda", "F1-U1", "F1-U2", False), ("A", "F1-U3", "F1-U6", True), ("Refs", "F1-U7", "F1-U10", False))
    spans = segment.to_spans(segment.validate(r, REFS))
    assert [(s.start, s.end, s.content) for s in spans] == [(0, 1, False), (2, 5, True), (6, 9, False)]


def test_all_non_content_treated_as_content():
    r = resp(("Agenda", "F1-U1", "F1-U10", False))
    assert segment.to_spans(segment.validate(r, REFS))[0].content


def test_fallback_on_llm_failure(monkeypatch):
    def boom(*a, **k):
        raise segment.llm.LLMError("x")
    monkeypatch.setattr(segment.llm, "chat_json", boom)
    units = [Unit(f"F1-U{i}", f"Slide {i}", f"Title {i}\nbody") for i in range(1, 21)]
    spans = segment.segment_chapter("Ch", units)
    assert [(s.start, s.end) for s in spans] == [(0, 7), (8, 15), (16, 19)]


def test_windows_merge(monkeypatch):
    def fake(system, user, schema, max_tokens=None):
        refs = [l.split("]")[0][1:] for l in user.splitlines() if l.startswith("[")]
        return SegResponse(topics=[SegTopic(title="T", start_ref=refs[0], end_ref=refs[-1])])
    monkeypatch.setattr(segment.llm, "chat_json", fake)
    units = [Unit(f"F1-U{i}", f"S{i}", "x") for i in range(1, 61)]
    spans = segment.segment_chapter("Ch", units)
    assert spans[0].start == 0 and spans[-1].end == 59
    assert all(b.start == a.end + 1 for a, b in zip(spans, spans[1:]))
