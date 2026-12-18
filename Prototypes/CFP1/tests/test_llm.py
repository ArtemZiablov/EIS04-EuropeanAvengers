import json

import pytest
from pydantic import BaseModel

from app import llm


class Out(BaseModel):
    x: int


class FakeResp:
    def __init__(self, content, status=200):
        self.status_code = status
        self._c = content
        self.text = content

    def json(self):
        return {"message": {"content": self._c}}


def test_valid(monkeypatch):
    monkeypatch.setattr(llm.httpx, "post", lambda *a, **k: FakeResp('{"x": 1}'))
    assert llm.chat_json("s", "u", Out).x == 1


def test_retry_then_ok(monkeypatch):
    replies = iter(["not json", '{"x": 2}'])
    monkeypatch.setattr(llm.httpx, "post", lambda *a, **k: FakeResp(next(replies)))
    assert llm.chat_json("s", "u", Out).x == 2


def test_fails_after_two(monkeypatch):
    monkeypatch.setattr(llm.httpx, "post", lambda *a, **k: FakeResp('{"x": "bad"}'))
    with pytest.raises(llm.LLMError):
        llm.chat_json("s", "u", Out)
