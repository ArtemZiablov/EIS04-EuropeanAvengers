"""Orchestrates the pipeline as a background job with progress and timings."""
import logging
import time
from pathlib import Path

from app import config, db, llm, prompts
from app.pipeline import chapters as chapters_mod
from app.pipeline import links as links_mod
from app.pipeline import questions, segment, select

log = logging.getLogger("runner")


def _progress(conn, pack_id: int, step: str, done: int, total: int, message: str = "") -> None:
    conn.execute("INSERT INTO progress(pack_id, step, done, total, message) VALUES (?,?,?,?,?) "
                 "ON CONFLICT(pack_id) DO UPDATE SET step=excluded.step, done=excluded.done, "
                 "total=excluded.total, message=excluded.message", (pack_id, step, done, total, message))
    conn.commit()


def run_pipeline(pack_id: int, files: list[tuple[str, Path]]) -> None:
    """Upload path: extract text, then generate topics/questions/links."""
    conn = db.connect()
    warnings: list[str] = []
    timings: dict[str, float] = {}
    try:
        llm.check_available()
        t0 = time.time()
        _progress(conn, pack_id, "extract", 0, len(files), "Extracting text")
        offset = 0
        for i, (filename, path) in enumerate(files, start=1):
            n, w = chapters_mod.store_file(conn, pack_id, i, filename, path, offset)
            offset += n
            warnings += w
            _progress(conn, pack_id, "extract", i, len(files), f"Extracted {filename}")
        timings["extract"] = time.time() - t0
        _generate(conn, pack_id, warnings, timings)
    except Exception as e:  # keep partial results, show a readable message
        _fail(conn, pack_id, e)
    finally:
        conn.close()


def rerun_pipeline(pack_id: int) -> None:
    """Regenerate topics, questions and links from the stored units."""
    conn = db.connect()
    try:
        llm.check_available()
        _generate(conn, pack_id, [], {})
    except Exception as e:
        _fail(conn, pack_id, e)
    finally:
        conn.close()


def add_files_pipeline(pack_id: int, files: list[tuple[str, Path]]) -> None:
    """Add files to an existing pack: process only the new chapters; keep everything else."""
    conn = db.connect()
    warnings: list[str] = []
    timings: dict[str, float] = {}
    try:
        llm.check_available()
        pack = conn.execute("SELECT model FROM packs WHERE id=?", (pack_id,)).fetchone()
        if pack and pack["model"] != config.OLLAMA_MODEL:
            warnings.append(f"Pack was generated with {pack['model']}; new files use {config.OLLAMA_MODEL}.")
        t0 = time.time()
        file_idx = next_file_index(conn, pack_id)
        offset = conn.execute("SELECT COALESCE(MAX(order_idx), -1) + 1 FROM chapters WHERE pack_id=?",
                              (pack_id,)).fetchone()[0]
        _progress(conn, pack_id, "extract", 0, len(files), "Extracting text")
        before = {r["id"] for r in conn.execute("SELECT id FROM chapters WHERE pack_id=?", (pack_id,))}
        for i, (filename, path) in enumerate(files):
            n, w = chapters_mod.store_file(conn, pack_id, file_idx + i, filename, path, offset)
            offset += n
            warnings += w
            _progress(conn, pack_id, "extract", i + 1, len(files), f"Extracted {filename}")
        new_ids = [r["id"] for r in conn.execute("SELECT id FROM chapters WHERE pack_id=?", (pack_id,))
                   if r["id"] not in before]
        timings["extract"] = time.time() - t0
        _generate(conn, pack_id, warnings, timings, chapter_ids=new_ids)
    except Exception as e:
        _fail(conn, pack_id, e)
    finally:
        conn.close()


def next_file_index(conn, pack_id: int) -> int:
    """Next free F<n> number for unit refs in this pack."""
    nums = [int(r["ref"].split("-")[0][1:]) for r in conn.execute(
        "SELECT DISTINCT u.ref FROM units u JOIN chapters c ON c.id=u.chapter_id WHERE c.pack_id=?", (pack_id,))]
    files = conn.execute("SELECT COUNT(*) FROM files WHERE pack_id=?", (pack_id,)).fetchone()[0]
    return max(nums + [files]) + 1


def reset_for_rerun(conn, pack_id: int) -> None:
    """Delete generated content (cascades to ratings) and stamp the pack with the current settings."""
    conn.execute("DELETE FROM links WHERE pack_id=?", (pack_id,))
    conn.execute("DELETE FROM topics WHERE chapter_id IN (SELECT id FROM chapters WHERE pack_id=?)", (pack_id,))
    conn.execute("UPDATE packs SET status='processing', error=NULL, model=?, prompt_version=?, num_ctx=?, max_topics=? "
                 "WHERE id=?",
                 (config.OLLAMA_MODEL, prompts.PROMPT_VERSION, config.OLLAMA_NUM_CTX, config.MAX_TOPICS, pack_id))
    conn.execute("INSERT INTO progress(pack_id, step, done, total, message) VALUES (?,?,?,?,?) "
                 "ON CONFLICT(pack_id) DO UPDATE SET step=excluded.step, done=0, total=1, message=excluded.message",
                 (pack_id, "queued", 0, 1, "Queued (re-run)"))
    conn.commit()


def _fail(conn, pack_id: int, e: Exception) -> None:
    log.exception("pipeline failed")
    conn.execute("UPDATE packs SET status='error', error=? WHERE id=?", (str(e), pack_id))
    conn.commit()


def _generate(conn, pack_id: int, warnings: list[str], timings: dict[str, float],
              chapter_ids: list[int] | None = None) -> None:
    """Steps 3-7: segment (given chapters, default all), questions+summary for topics that
    have none yet, links (new ones only), done."""
    row = conn.execute("SELECT max_topics FROM packs WHERE id=?", (pack_id,)).fetchone()
    cap = (row["max_topics"] or 0) if row else 0  # packs from before experiment mode have no cap
    _progress(conn, pack_id, "segment", 0, 1, "Loading model")
    t0 = time.time()
    llm.warm_up()
    timings["model load"] = time.time() - t0

    t0 = time.time()
    chs = conn.execute("SELECT id, title FROM chapters WHERE pack_id=? ORDER BY order_idx", (pack_id,)).fetchall()
    if chapter_ids is not None:
        chs = [c for c in chs if c["id"] in chapter_ids]
    if not chs and chapter_ids is None:
        raise ValueError("No text could be extracted from the uploaded files.")
    for i, ch in enumerate(chs):
        _progress(conn, pack_id, "segment", i, len(chs), f"Finding topics in '{ch['title']}'")
        rows = conn.execute("SELECT ref, label, text FROM units WHERE chapter_id=? ORDER BY id", (ch["id"],)).fetchall()
        units = [segment.Unit(r["ref"], r["label"], r["text"]) for r in rows]
        k = 0
        for sp in segment.segment_chapter(ch["title"], units):
            if not sp.content:
                continue  # intro/admin units: kept for coverage, no topic
            conn.execute("INSERT INTO topics(chapter_id, title, unit_start, unit_end, order_idx, selected) "
                         "VALUES (?,?,?,?,?,?)",
                         (ch["id"], sp.title, units[sp.start].ref, units[sp.end].ref, k, 0 if cap else 1))
            k += 1
        conn.commit()
    timings["segment"] = time.time() - t0

    if cap:
        t0 = time.time()
        _progress(conn, pack_id, "select", 0, 1, f"Picking the {cap} most important topics")
        select.select_topics(conn, pack_id, cap, warnings)
        timings["select"] = time.time() - t0

    t0 = time.time()
    topics = conn.execute("SELECT t.id, t.title, t.chapter_id, t.unit_start, t.unit_end FROM topics t "
                          "JOIN chapters c ON c.id=t.chapter_id WHERE c.pack_id=? "
                          "AND t.selected=1 AND NOT EXISTS (SELECT 1 FROM questions q WHERE q.topic_id=t.id) "
                          "ORDER BY c.order_idx, t.order_idx", (pack_id,)).fetchall()
    failed = 0
    for i, t in enumerate(topics):
        _progress(conn, pack_id, "questions", i, len(topics), f"Generating questions: {i} / {len(topics)} topics")
        try:
            content = questions.generate_topic_content(t["title"], _topic_texts(conn, t))
        except llm.LLMError as e:
            failed += 1
            warnings.append(f"Topic '{t['title']}': {e}")
            continue
        for k, q in enumerate(content.questions):
            conn.execute("INSERT INTO questions(topic_id, text, llm_type, order_idx) VALUES (?,?,?,?)",
                         (t["id"], q.text.strip(), q.type, k))
        conn.execute("UPDATE topics SET summary=? WHERE id=?", (content.summary, t["id"]))
        conn.commit()
    timings["questions"] = time.time() - t0

    t0 = time.time()
    _progress(conn, pack_id, "links", 0, 1, "Proposing links")
    infos = [links_mod.TopicInfo(r["id"], r["chapter_id"], r["ctitle"], r["title"], r["summary"])
             for r in conn.execute("SELECT t.id, t.chapter_id, c.title AS ctitle, t.title, t.summary FROM topics t "
                                   "JOIN chapters c ON c.id=t.chapter_id WHERE c.pack_id=? AND t.selected=1 AND t.summary IS NOT NULL",
                                   (pack_id,))]
    existing = [links_mod.Link(r["source_topic_id"], r["target_topic_id"], r["reason"], r["scope"])
                for r in conn.execute("SELECT source_topic_id, target_topic_id, reason, scope FROM links WHERE pack_id=?",
                                      (pack_id,))]
    for l in links_mod.propose_links(infos, existing):
        conn.execute("INSERT INTO links(pack_id, source_topic_id, target_topic_id, reason, scope) VALUES (?,?,?,?,?)",
                     (pack_id, l.source, l.target, l.reason, l.scope))
    timings["links"] = time.time() - t0

    if failed:
        warnings.insert(0, f"{failed} topic(s) failed question generation.")
    timing_msg = ", ".join(f"{k} {v:.0f}s" for k, v in timings.items())
    _progress(conn, pack_id, "done", 1, 1, f"Done ({timing_msg})")
    conn.execute("UPDATE packs SET status='ready', error=? WHERE id=?", ("\n".join(warnings) or None, pack_id))
    conn.commit()


def _topic_texts(conn, topic) -> list[str]:
    ids = conn.execute("SELECT id FROM units WHERE chapter_id=? AND ref IN (?,?)",
        (topic["chapter_id"], topic["unit_start"], topic["unit_end"])).fetchall()
    lo, hi = min(r["id"] for r in ids), max(r["id"] for r in ids)
    return [r["text"] for r in conn.execute(
        "SELECT text FROM units WHERE chapter_id=? AND id BETWEEN ? AND ? ORDER BY id", (topic["chapter_id"], lo, hi))]
