import time

import pytest
from fastapi.testclient import TestClient

from app import config, db, llm
from app.models import SegResponse, SegTopic
from app.pipeline import select
from app.pipeline.select import Candidate
from tests.make_fixtures import FIX
from tests.test_runner import fake_chat


def cand(i, ch, n=1, sel=False):
    return Candidate(i, ch, f"C{ch}", f"t{i}", n, "preview", sel)


def test_pick_follows_ranking_with_chapter_cap():
    cands = [cand(1, 1), cand(2, 1), cand(3, 1), cand(4, 2)]
    # model loves chapter 1; cap k-1=2 per chapter forces the chapter-2 topic in
    assert select.pick([1, 2, 3, 4], cands, 3) == [1, 2, 4]


def test_pick_single_chapter_has_no_cap():
    cands = [cand(i, 1) for i in range(1, 6)]
    assert select.pick([5, 4, 3, 2, 1], cands, 3) == [5, 4, 3]


def test_pick_ignores_unknown_and_duplicate_ids_and_fills_by_size():
    cands = [cand(1, 1, 2), cand(2, 2, 9), cand(3, 2, 5)]
    assert select.pick([99, 1, 1], cands, 3) == [1, 2, 3]
    assert select.pick([], cands, 2) == [2, 1]  # biggest first, cap 1 per chapter


def test_pick_ties_prefer_incumbents():
    cands = [cand(1, 1, 3), cand(2, 1, 3, sel=True), cand(3, 2, 3)]
    assert select.pick([], cands, 2) == [2, 3]


def test_tournament_for_many_candidates(monkeypatch):
    seen = []
    def fake_ask(cands, n):
        seen.append(len(cands))
        return [c.id for c in cands][::-1]
    monkeypatch.setattr(select, "_ask", fake_ask)
    cands = [cand(i, 1 + i % 2) for i in range(1, 101)]
    ranked = select.rank(cands, 3)
    assert max(seen) <= select.BATCH and ranked


# ---- integration (fake LLM): many topics per chapter, cap of 3
def seg_each_unit(system, user, schema, max_tokens=None):
    if schema is SegResponse:
        refs = [l.split("]")[0][1:] for l in user.splitlines() if l.startswith("[")]
        return SegResponse(topics=[SegTopic(title=f"Topic {r}", start_ref=r, end_ref=r) for r in refs])
    return fake_chat(system, user, schema, max_tokens)


@pytest.fixture
def env(tmp_path, monkeypatch):
    monkeypatch.setattr(config, "DATA_DIR", tmp_path)
    monkeypatch.setattr(config, "DB_PATH", tmp_path / "app.db")
    monkeypatch.setattr(config, "UPLOAD_DIR", tmp_path / "uploads")
    monkeypatch.setattr(llm, "chat_json", seg_each_unit)
    monkeypatch.setattr(llm, "check_available", lambda: None)
    monkeypatch.setattr(llm, "warm_up", lambda: None)


def wait(c, pid):
    for _ in range(150):
        if c.get(f"/api/packs/{pid}/progress").json()["status"] != "processing":
            break
        time.sleep(0.1)
    return c.get(f"/api/packs/{pid}/progress").json()


def upload(c, files):
    return c.post("/api/packs", data={"name": "t"}, files=[("files", (n, (FIX / n).read_bytes())) for n in files]).json()["pack_id"]


def test_cap_three_topics_nine_questions(env):
    from app.main import app
    with TestClient(app) as c:
        pid = upload(c, ["deck.pptx", "notes.txt", "doc.md"])
        assert wait(c, pid)["status"] == "ready"
        d = c.get(f"/api/packs/{pid}").json()
        topics = [t for ch in d["chapters"] for t in ch["topics"]]
        assert len(topics) == 3 and all(len(t["questions"]) == 3 for t in topics)
        assert len(d["chapters"]) >= 2 and d["pack"]["max_topics"] == 3
        assert len(c.get(f"/api/packs/{pid}/graph").json()["nodes"]) == 3
        conn = db.connect()
        assert conn.execute("SELECT COUNT(*) FROM topics").fetchone()[0] > 3          # candidates kept
        assert conn.execute("SELECT COUNT(*) FROM questions").fetchone()[0] == 9
        res = c.get(f"/api/packs/{pid}/results").json()
        assert res["coverage"]["topics"] == 3
        conn.close()


def test_no_cap_keeps_all_topics(env, monkeypatch):
    monkeypatch.setattr(config, "MAX_TOPICS", 0)
    from app.main import app
    with TestClient(app) as c:
        pid = upload(c, ["deck.pptx", "notes.txt"])
        assert wait(c, pid)["status"] == "ready"
        conn = db.connect()
        assert conn.execute("SELECT COUNT(*) FROM topics WHERE selected=0").fetchone()[0] == 0
        conn.close()


def test_add_files_repicks_and_replaced_topic_loses_ratings(env):
    from app.main import app
    with TestClient(app) as c:
        pid = upload(c, ["deck.pptx"])
        assert wait(c, pid)["status"] == "ready"
        rid = c.post(f"/api/packs/{pid}/raters", json={"name": "A"}).json()["rater_id"]
        qs = c.get(f"/api/raters/{rid}/items").json()["questions"]
        for q in qs:
            c.put(f"/api/raters/{rid}/questions/{q['id']}", json={"relevant": True})
        # fake ranking prefers the LAST listed candidate, so topics of the new file replace old ones
        assert c.post(f"/api/packs/{pid}/files", files=[("files", ("notes.txt", (FIX / "notes.txt").read_bytes()))]).status_code == 200
        assert wait(c, pid)["status"] == "ready"
        conn = db.connect()
        assert conn.execute("SELECT COUNT(*) FROM topics WHERE selected=1").fetchone()[0] == 3
        assert conn.execute("SELECT COUNT(*) FROM questions").fetchone()[0] == 9
        left = conn.execute("SELECT COUNT(*) FROM question_ratings").fetchone()[0]
        assert left < 9   # at least one replaced topic took its ratings with it
        conn.close()


def test_migration_adds_columns_to_old_db(tmp_path, monkeypatch):
    import sqlite3
    monkeypatch.setattr(config, "DATA_DIR", tmp_path)
    monkeypatch.setattr(config, "DB_PATH", tmp_path / "app.db")
    old = sqlite3.connect(tmp_path / "app.db")
    old.executescript("CREATE TABLE packs(id INTEGER PRIMARY KEY, name TEXT, created_at TEXT, status TEXT, error TEXT,"
                      " model TEXT, prompt_version TEXT, num_ctx INTEGER);"
                      "CREATE TABLE topics(id INTEGER PRIMARY KEY, chapter_id INTEGER, title TEXT, summary TEXT,"
                      " unit_start TEXT, unit_end TEXT, order_idx INTEGER);"
                      "INSERT INTO topics(chapter_id, title) VALUES (1, 'old');")
    old.commit(); old.close()
    db.init_db()
    conn = db.connect()
    assert conn.execute("SELECT selected FROM topics").fetchone()[0] == 1
    assert "max_topics" in {r["name"] for r in conn.execute("PRAGMA table_info(packs)")}
    conn.close()
