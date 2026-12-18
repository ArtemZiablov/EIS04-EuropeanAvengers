from app.models import LinksResponse, LLMLink
from app.pipeline import links
from app.pipeline.links import TopicInfo


def topics():
    return [TopicInfo(1, 10, "A", "t1", "s"), TopicInfo(2, 10, "A", "t2", "s"),
            TopicInfo(3, 20, "B", "t3", "s")]


def resp(*pairs):
    return LinksResponse(links=[LLMLink(source=a, target=b, reason="r") for a, b in pairs])


def test_scope_computed_in_code():
    out = links.validate(resp(("T1", "T2"), ("T1", "T3")), topics())
    assert [(l.source, l.target, l.scope) for l in out] == [(1, 2, "within"), (1, 3, "cross")]


def test_invalid_and_duplicates_dropped():
    out = links.validate(resp(("T1", "T1"), ("T1", "T99"), ("T1", "T2"), ("T2", "T1"), ("x", "T2")), topics())
    assert len(out) == 1


def test_cap_per_topic(monkeypatch):
    ts = [TopicInfo(i, 1, "A", "t", "s") for i in range(1, 10)]
    out = links.validate(resp(*[("T1", f"T{i}") for i in range(2, 10)]), ts)
    assert len(out) == 4
