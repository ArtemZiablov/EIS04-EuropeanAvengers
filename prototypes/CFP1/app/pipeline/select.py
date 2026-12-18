"""Experiment mode: keep only the N most important topics per pack."""
import logging
import re
from dataclasses import dataclass

from app import config, llm, prompts
from app.models import SelectResponse

log = logging.getLogger("select")
PREVIEW_CHARS = 200
BATCH = 40  # candidates per LLM call


@dataclass
class Candidate:
    id: int
    chapter_id: int
    chapter_title: str
    title: str
    n_units: int
    preview: str
    selected: bool


def pick(ranked: list[int], cands: list[Candidate], k: int) -> list[int]:
    """Choose k topic ids. `ranked` is the model's order (may be invalid/short); gaps are filled by size.
    With several chapters, at most k-1 topics come from one chapter so both link scopes can occur."""
    by_id = {c.id: c for c in cands}
    order: list[int] = []
    for i in ranked:
        if i in by_id and i not in order:
            order.append(i)
    rest = sorted((c for c in cands if c.id not in order), key=lambda c: (-c.n_units, not c.selected, c.id))
    order += [c.id for c in rest]
    multi = len({c.chapter_id for c in cands}) >= 2
    cap = k - 1 if (multi and k > 1) else k
    chosen: list[int] = []
    per_chapter: dict[int, int] = {}
    for i in order:
        ch = by_id[i].chapter_id
        if len(chosen) < k and per_chapter.get(ch, 0) < cap:
            chosen.append(i)
            per_chapter[ch] = per_chapter.get(ch, 0) + 1
    for i in order:  # not enough because of the cap: fill ignoring it
        if len(chosen) < k and i not in chosen:
            chosen.append(i)
    return chosen


def _render(cands: list[Candidate]) -> str:
    return "\n".join(f"T{c.id} [{c.chapter_title}] {c.title}{' [currently selected]' if c.selected else ''}: "
                     f"{c.preview}" for c in cands)


def _ask(cands: list[Candidate], n: int) -> list[int]:
    resp = llm.chat_json(prompts.SELECT_SYSTEM.format(n=n), prompts.SELECT_USER.format(topics=_render(cands)),
                         SelectResponse, max_tokens=120)
    ids = []
    for raw in resp.topic_ids:
        m = re.fullmatch(r"T?(\d+)", raw.strip())
        if m:
            ids.append(int(m.group(1)))
    return ids


def rank(cands: list[Candidate], k: int) -> list[int]:
    """LLM ranking. Many candidates: tournament in batches of BATCH, then a final ranking."""
    pool = cands
    while len(pool) > BATCH:
        winners: list[Candidate] = []
        for s in range(0, len(pool), BATCH):
            chunk = pool[s:s + BATCH]
            ids = pick(_ask(chunk, k + 3), chunk, min(k, len(chunk)))
            winners += [c for c in chunk if c.id in ids]
        pool = winners
    return _ask(pool, k + 3)


def load_candidates(conn, pack_id: int) -> list[Candidate]:
    out = []
    for t in conn.execute("SELECT t.id, t.chapter_id, c.title AS ctitle, t.title, t.unit_start, t.unit_end, t.selected "
                          "FROM topics t JOIN chapters c ON c.id=t.chapter_id WHERE c.pack_id=? "
                          "ORDER BY c.order_idx, t.order_idx", (pack_id,)):
        ids = [r["id"] for r in conn.execute("SELECT id FROM units WHERE chapter_id=? AND ref IN (?,?)",
                                             (t["chapter_id"], t["unit_start"], t["unit_end"]))]
        lo, hi = min(ids), max(ids)
        units = conn.execute("SELECT text FROM units WHERE chapter_id=? AND id BETWEEN ? AND ? ORDER BY id",
                             (t["chapter_id"], lo, hi)).fetchall()
        preview = " ".join(units[0]["text"].split())[:PREVIEW_CHARS] if units else ""
        out.append(Candidate(t["id"], t["chapter_id"], t["ctitle"], t["title"], len(units), preview, bool(t["selected"])))
    return out


def select_topics(conn, pack_id: int, k: int, warnings: list[str]) -> None:
    """Mark the k best topics selected. Topics that lose their place lose questions, ratings and links."""
    cands = load_candidates(conn, pack_id)
    if len(cands) <= k:
        chosen = [c.id for c in cands]
    else:
        try:
            ranked = rank(cands, k)
        except llm.LLMError as e:
            warnings.append(f"Topic selection fell back to topic size: {e}")
            ranked = []
        chosen = pick(ranked, cands, k)
    chosen_set = set(chosen)
    for c in cands:
        if c.id in chosen_set:
            conn.execute("UPDATE topics SET selected=1 WHERE id=?", (c.id,))
        elif c.selected:  # incumbent replaced
            conn.execute("DELETE FROM questions WHERE topic_id=?", (c.id,))
            conn.execute("DELETE FROM links WHERE source_topic_id=? OR target_topic_id=?", (c.id, c.id))
            conn.execute("UPDATE topics SET selected=0, summary=NULL WHERE id=?", (c.id,))
        else:
            conn.execute("UPDATE topics SET selected=0 WHERE id=?", (c.id,))
    conn.commit()
