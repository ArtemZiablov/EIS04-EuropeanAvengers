import time

from fastapi.testclient import TestClient

from app import config, db, llm
from app.models import (LinksResponse, LLMLink, LLMQuestion, SegResponse, SegTopic, SelectResponse,
                        TopicContentResponse)
from tests.make_fixtures import FIX


def fake_chat(system, user, schema, max_tokens=None):
    if schema is SegResponse:
        refs = [l.split("]")[0][1:] for l in user.splitlines() if l.startswith("[")]
        return SegResponse(topics=[SegTopic(title="Topic", start_ref=refs[0], end_ref=refs[-1])])
    if schema is SelectResponse:  # rank candidates in reverse listing order
        ids = [l.split()[0] for l in user.splitlines() if l.startswith("T")]
        return SelectResponse(topic_ids=ids[::-1])
    if schema is TopicContentResponse:
        return TopicContentResponse(questions=[LLMQuestion(text=f"Question {i}?", type="recall") for i in range(3)],
                                    summary="A summary.")
    return LinksResponse(links=[LLMLink(source="T1", target="T2", reason="because")])


def test_full_pipeline(tmp_path, monkeypatch):
    monkeypatch.setattr(config, "DATA_DIR", tmp_path)
    monkeypatch.setattr(config, "DB_PATH", tmp_path / "app.db")
    monkeypatch.setattr(config, "UPLOAD_DIR", tmp_path / "uploads")
    monkeypatch.setattr(llm, "chat_json", fake_chat)
    monkeypatch.setattr(llm, "check_available", lambda: None)
    monkeypatch.setattr(llm, "warm_up", lambda: None)
    monkeypatch.setattr(config, "MAX_TOPICS", 0)  # these tests cover the uncapped pipeline
    from app.main import app
    with TestClient(app) as c:
        r = c.post("/api/packs", data={"name": "t"}, files=[
            ("files", ("deck.pptx", (FIX / "deck.pptx").read_bytes())),
            ("files", ("doc.md", (FIX / "doc.md").read_bytes()))])
        pid = r.json()["pack_id"]
        for _ in range(100):
            p = c.get(f"/api/packs/{pid}/progress").json()
            if p["status"] != "processing":
                break
            time.sleep(0.1)
        assert p["status"] == "ready", p
        conn = db.connect()
        assert conn.execute("SELECT COUNT(*) FROM questions").fetchone()[0] == 3 * conn.execute("SELECT COUNT(*) FROM topics").fetchone()[0]
        assert conn.execute("SELECT COUNT(*) FROM links").fetchone()[0] >= 0
        d = c.get(f"/api/packs/{pid}").json()
        assert d["chapters"] and d["chapters"][0]["topics"][0]["source"]
        assert len(d["chapters"][0]["topics"][0]["questions"]) == 3
        g = c.get(f"/api/packs/{pid}/graph").json()
        assert g["nodes"] and all(l["scope"] in ("within", "cross") for l in g["links"])
        assert c.post("/api/packs", data={"name": "x"}, files=[("files", ("a.ppt", b"x"))]).status_code == 400
        assert c.delete(f"/api/packs/{pid}").status_code == 200
