import pytest

from app import config
from app.models import LLMQuestion, TopicContentResponse
from app.pipeline import questions


def _qs(n):
    return [LLMQuestion(text=f"Question number {i}?", type="recall") for i in range(n)]


def test_three_questions_and_summary(monkeypatch):
    monkeypatch.setattr(questions.llm, "chat_json",
                        lambda *a, **k: TopicContentResponse(questions=_qs(3), summary="  A  summary. "))
    out = questions.generate_topic_content("T", ["a"])
    assert len(out.questions) == 3 and out.summary == "A summary."


def test_schema_enforces_three():
    with pytest.raises(Exception):
        TopicContentResponse(questions=_qs(1), summary="s s s")


def test_truncation(monkeypatch):
    monkeypatch.setattr(config, "OLLAMA_NUM_CTX", 8192)
    assert len(questions.build_material(["x" * 50000])) == 16000
