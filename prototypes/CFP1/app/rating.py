"""Rater routes: blinded items, shuffling, autosave."""
import random
from datetime import datetime, timezone

from fastapi import APIRouter, HTTPException

from app import config, db
from app.models import LinkRatingIn, QuestionRatingIn, RaterIn

router = APIRouter(prefix="/api")


def _now() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def _rows(sql: str, params: tuple = ()) -> list[dict]:
    conn = db.connect()
    try:
        return [dict(r) for r in conn.execute(sql, params).fetchall()]
    finally:
        conn.close()


@router.get("/packs/{pack_id}/raters")
def list_raters(pack_id: int) -> list[dict]:
    return _rows("SELECT id, name FROM raters WHERE pack_id=? ORDER BY id", (pack_id,))


@router.post("/packs/{pack_id}/raters")
def create_rater(pack_id: int, body: RaterIn) -> dict:
    name = body.name.strip()
    if not _rows("SELECT id FROM packs WHERE id=?", (pack_id,)):
        raise HTTPException(404, "Pack not found")
    existing = _rows("SELECT id FROM raters WHERE pack_id=? AND lower(name)=lower(?)", (pack_id, name))
    if existing:  # resume
        return {"rater_id": existing[0]["id"]}
    conn = db.connect()
    try:
        rid = conn.execute("INSERT INTO raters(pack_id, name) VALUES (?,?)", (pack_id, name)).lastrowid
        conn.commit()
    finally:
        conn.close()
    return {"rater_id": rid}


@router.get("/raters/{rater_id}/items")
def items(rater_id: int) -> dict:
    rater = _rows("SELECT r.id, r.name, r.pack_id, p.name AS pack_name FROM raters r JOIN packs p ON p.id=r.pack_id "
                  "WHERE r.id=?", (rater_id,))
    if not rater:
        raise HTTPException(404, "Rater not found")
    rater = rater[0]
    pid = rater["pack_id"]
    # Deliberately omits llm_type and link scope; link reason only if the config flag is set.
    questions = _rows(
        "SELECT q.id, q.text, t.id AS topic_id, t.title AS topic_title, c.title AS chapter_title, "
        "t.unit_start, t.unit_end, qr.relevant, qr.exam_like, qr.answerable, qr.rater_type "
        "FROM questions q JOIN topics t ON t.id=q.topic_id JOIN chapters c ON c.id=t.chapter_id "
        "LEFT JOIN question_ratings qr ON qr.question_id=q.id AND qr.rater_id=? "
        "WHERE c.pack_id=? ORDER BY q.id", (rater_id, pid))
    links = _rows(
        "SELECT l.id, l.reason, ta.title AS a_title, ta.summary AS a_summary, ca.title AS a_chapter, "
        "tb.title AS b_title, tb.summary AS b_summary, cb.title AS b_chapter, lr.score "
        "FROM links l JOIN topics ta ON ta.id=l.source_topic_id JOIN chapters ca ON ca.id=ta.chapter_id "
        "JOIN topics tb ON tb.id=l.target_topic_id JOIN chapters cb ON cb.id=tb.chapter_id "
        "LEFT JOIN link_ratings lr ON lr.link_id=l.id AND lr.rater_id=? WHERE l.pack_id=? ORDER BY l.id",
        (rater_id, pid))
    for l in links:
        if not config.SHOW_LINK_REASON_TO_RATERS:
            del l["reason"]
    rng = random.Random(rater_id)
    rng.shuffle(questions)
    rng.shuffle(links)
    return {"rater": {"id": rater["id"], "name": rater["name"]}, "pack_name": rater["pack_name"],
            "pack_id": pid, "questions": questions, "links": links}


@router.get("/topics/{topic_id}/source")
def topic_source(topic_id: int) -> dict:
    t = _rows("SELECT chapter_id, unit_start, unit_end FROM topics WHERE id=?", (topic_id,))
    if not t:
        raise HTTPException(404, "Topic not found")
    t = t[0]
    ids = _rows("SELECT id FROM units WHERE chapter_id=? AND ref IN (?,?)", (t["chapter_id"], t["unit_start"], t["unit_end"]))
    lo, hi = min(r["id"] for r in ids), max(r["id"] for r in ids)
    units = _rows("SELECT label, text FROM units WHERE chapter_id=? AND id BETWEEN ? AND ? ORDER BY id",
                  (t["chapter_id"], lo, hi))
    return {"units": units}


@router.put("/raters/{rater_id}/questions/{qid}")
def rate_question(rater_id: int, qid: int, body: QuestionRatingIn) -> dict:
    fields = body.model_dump(exclude_unset=True)
    conn = db.connect()
    try:
        if not conn.execute("SELECT 1 FROM raters r JOIN questions q ON 1=1 JOIN topics t ON t.id=q.topic_id "
                            "JOIN chapters c ON c.id=t.chapter_id WHERE r.id=? AND q.id=? AND c.pack_id=r.pack_id",
                            (rater_id, qid)).fetchone():
            raise HTTPException(404, "Rater or question not found")
        conn.execute("INSERT OR IGNORE INTO question_ratings(rater_id, question_id) VALUES (?,?)", (rater_id, qid))
        for k, v in fields.items():
            conn.execute(f"UPDATE question_ratings SET {k}=? WHERE rater_id=? AND question_id=?",
                         (int(v) if isinstance(v, bool) else v, rater_id, qid))
        conn.execute("UPDATE question_ratings SET updated_at=? WHERE rater_id=? AND question_id=?",
                     (_now(), rater_id, qid))
        conn.commit()
    finally:
        conn.close()
    return {"ok": True}


@router.put("/raters/{rater_id}/links/{lid}")
def rate_link(rater_id: int, lid: int, body: LinkRatingIn) -> dict:
    conn = db.connect()
    try:
        if not conn.execute("SELECT 1 FROM raters r JOIN links l ON l.pack_id=r.pack_id WHERE r.id=? AND l.id=?",
                            (rater_id, lid)).fetchone():
            raise HTTPException(404, "Rater or link not found")
        conn.execute("INSERT INTO link_ratings(rater_id, link_id, score, updated_at) VALUES (?,?,?,?) "
                     "ON CONFLICT(rater_id, link_id) DO UPDATE SET score=excluded.score, updated_at=excluded.updated_at",
                     (rater_id, lid, body.score, _now()))
        conn.commit()
    finally:
        conn.close()
    return {"ok": True}
