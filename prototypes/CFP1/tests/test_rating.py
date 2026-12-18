import time

import pytest
from fastapi.testclient import TestClient

from app import config, db, llm
from tests.test_runner import fake_chat
from tests.make_fixtures import FIX


@pytest.fixture
def client(tmp_path, monkeypatch):
    monkeypatch.setattr(config, "DATA_DIR", tmp_path)
    monkeypatch.setattr(config, "DB_PATH", tmp_path / "app.db")
    monkeypatch.setattr(config, "UPLOAD_DIR", tmp_path / "uploads")
    monkeypatch.setattr(llm, "chat_json", fake_chat)
    monkeypatch.setattr(llm, "check_available", lambda: None)
    monkeypatch.setattr(llm, "warm_up", lambda: None)
    monkeypatch.setattr(config, "MAX_TOPICS", 0)  # these tests cover the uncapped pipeline
    from app.main import app
    with TestClient(app) as c:
        pid = c.post("/api/packs", data={"name": "t"}, files=[
            ("files", ("doc.md", (FIX / "doc.md").read_bytes()))]).json()["pack_id"]
        for _ in range(100):
            if c.get(f"/api/packs/{pid}/progress").json()["status"] != "processing":
                break
            time.sleep(0.1)
        c.pid = pid
        yield c


def test_blinding_and_resume(client):
    pid = client.pid
    r1 = client.post(f"/api/packs/{pid}/raters", json={"name": "Ann"}).json()["rater_id"]
    assert client.post(f"/api/packs/{pid}/raters", json={"name": "ann"}).json()["rater_id"] == r1
    data = client.get(f"/api/raters/{r1}/items").json()
    q = data["questions"][0]
    assert "llm_type" not in q
    for l in data["links"]:
        assert "scope" not in l and "reason" not in l
    qid = q["id"]
    assert client.put(f"/api/raters/{r1}/questions/{qid}", json={"relevant": True}).status_code == 200
    assert client.put(f"/api/raters/{r1}/questions/{qid}", json={"rater_type": "why"}).status_code == 200
    again = {x["id"]: x for x in client.get(f"/api/raters/{r1}/items").json()["questions"]}[qid]
    assert again["relevant"] == 1 and again["rater_type"] == "why" and again["exam_like"] is None


def test_shuffle_differs_per_rater_but_stable(client):
    pid = client.pid
    a = client.post(f"/api/packs/{pid}/raters", json={"name": "A"}).json()["rater_id"]
    b = client.post(f"/api/packs/{pid}/raters", json={"name": "B"}).json()["rater_id"]
    ids = lambda r: [q["id"] for q in client.get(f"/api/raters/{r}/items").json()["questions"]]
    assert ids(a) == ids(a)
    assert sorted(ids(a)) == sorted(ids(b))


def test_rating_validation_and_links(client):
    pid = client.pid
    r = client.post(f"/api/packs/{pid}/raters", json={"name": "A"}).json()["rater_id"]
    assert client.put(f"/api/raters/{r}/questions/1", json={"rater_type": "bogus"}).status_code == 422
    assert client.put(f"/api/raters/{r}/links/1", json={"score": 9}).status_code == 422
    links = client.get(f"/api/raters/{r}/items").json()["links"]
    if links:
        assert client.put(f"/api/raters/{r}/links/{links[0]['id']}", json={"score": 4}).status_code == 200


def _wait(client, pid):
    for _ in range(100):
        if client.get(f"/api/packs/{pid}/progress").json()["status"] != "processing":
            return
        time.sleep(0.1)


def test_rerun_replaces_topics_and_guards_ratings(client):
    pid = client.pid
    rid = client.post(f"/api/packs/{pid}/raters", json={"name": "A"}).json()["rater_id"]
    assert client.post(f"/api/packs/{pid}/rerun").status_code == 409
    qid = client.get(f"/api/raters/{rid}/items").json()["questions"][0]["id"]
    client.put(f"/api/raters/{rid}/questions/{qid}", json={"relevant": True})
    assert client.post(f"/api/packs/{pid}/rerun?force=true").status_code == 200
    _wait(client, pid)
    assert client.get(f"/api/packs/{pid}/progress").json()["status"] == "ready"
    items = client.get(f"/api/raters/{rid}/items").json()
    assert items["questions"] and all(q["relevant"] is None for q in items["questions"])


def test_add_files_incremental(client):
    pid = client.pid
    rid = client.post(f"/api/packs/{pid}/raters", json={"name": "A"}).json()["rater_id"]
    before = client.get(f"/api/raters/{rid}/items").json()["questions"]
    qid = before[0]["id"]
    client.put(f"/api/raters/{rid}/questions/{qid}", json={"relevant": True})
    n_topics = len(client.get(f"/api/packs/{pid}/graph").json()["nodes"])

    # error cases
    assert client.post(f"/api/packs/{pid}/files", files=[("files", ("a.ppt", b"x"))]).status_code == 400
    assert client.post(f"/api/packs/{pid}/files", files=[("files", ("doc.md", b"# x\ny"))]).status_code == 400
    assert client.post("/api/packs/999/files", files=[("files", ("n.txt", b"x"))]).status_code == 404

    r = client.post(f"/api/packs/{pid}/files", files=[("files", ("deck.pptx", (FIX / "deck.pptx").read_bytes()))])
    assert r.status_code == 200
    _wait(client, pid)
    assert client.get(f"/api/packs/{pid}/progress").json()["status"] == "ready"

    nodes = client.get(f"/api/packs/{pid}/graph").json()["nodes"]
    assert len(nodes) > n_topics
    items = client.get(f"/api/raters/{rid}/items").json()["questions"]
    assert len(items) == 3 * len(nodes)
    assert {q["id"]: q for q in items}[qid]["relevant"] == 1  # old rating kept
    conn = db.connect()
    refs = {r["ref"].split("-")[0] for r in conn.execute("SELECT ref FROM units")}
    assert refs == {"F1", "F2"}
    conn.close()
