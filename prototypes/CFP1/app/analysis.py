"""Metrics, agreement (Cohen's kappa), hypothesis check and CSV export."""
import csv
import io
import sqlite3
from collections import Counter
from statistics import mean, median

from app import config

TYPES = ["recall", "why", "how", "linking"]
CRITERIA = ["relevant", "exam_like", "answerable"]


def cohen_kappa(a: list, b: list) -> float | None:
    """Cohen's kappa for two equally long label lists. None if there is no data."""
    n = len(a)
    if n == 0 or n != len(b):
        return None
    po = sum(x == y for x, y in zip(a, b)) / n
    ca, cb = Counter(a), Counter(b)
    pe = sum(ca[k] * cb[k] for k in set(ca) | set(cb)) / (n * n)
    if pe == 1:
        return 1.0 if po == 1 else 0.0
    return (po - pe) / (1 - pe)


def _pct(num: int, den: int) -> float | None:
    return round(100 * num / den, 1) if den else None


def _round(x: float | None, d: int = 2) -> float | None:
    return None if x is None else round(x, d)


def compute_results(conn: sqlite3.Connection, pack_id: int) -> dict:
    pack = conn.execute("SELECT id, name, model, prompt_version, num_ctx, max_topics FROM packs WHERE id=?", (pack_id,)).fetchone()
    raters = [dict(r) for r in conn.execute("SELECT id, name FROM raters WHERE pack_id=? ORDER BY id", (pack_id,))]
    questions = [dict(r) for r in conn.execute(
        "SELECT q.id, q.llm_type FROM questions q JOIN topics t ON t.id=q.topic_id JOIN chapters c ON c.id=t.chapter_id "
        "WHERE c.pack_id=?", (pack_id,))]
    links = [dict(r) for r in conn.execute("SELECT id, scope FROM links WHERE pack_id=?", (pack_id,))]
    qr: dict[int, dict[int, dict]] = {r["id"]: {} for r in raters}
    for row in conn.execute("SELECT * FROM question_ratings WHERE rater_id IN (SELECT id FROM raters WHERE pack_id=?)", (pack_id,)):
        qr[row["rater_id"]][row["question_id"]] = dict(row)
    lr: dict[int, dict[int, int]] = {r["id"]: {} for r in raters}
    for row in conn.execute("SELECT * FROM link_ratings WHERE rater_id IN (SELECT id FROM raters WHERE pack_id=?)", (pack_id,)):
        if row["score"] is not None:
            lr[row["rater_id"]][row["link_id"]] = row["score"]

    # ---- questions, per rater
    per_rater = []
    for r in raters:
        ratings = qr[r["id"]]
        entry = {"rater": r["name"], "questions_rated": sum(1 for v in ratings.values() if v["relevant"] is not None),
                 "links_rated": len(lr[r["id"]])}
        for c in CRITERIA:
            vals = [v[c] for v in ratings.values() if v[c] is not None]
            entry[f"pct_{c}"] = _pct(sum(vals), len(vals))
        per_rater.append(entry)

    pair = raters[:2]
    both: dict = {}
    agreement: dict = {}
    if len(pair) == 2:
        a, b = qr[pair[0]["id"]], qr[pair[1]["id"]]
        for c in CRITERIA:
            common = [q for q in a if q in b and a[q][c] is not None and b[q][c] is not None]
            both[f"pct_both_{c}"] = _pct(sum(1 for q in common if a[q][c] and b[q][c]), len(common))
            xs, ys = [bool(a[q][c]) for q in common], [bool(b[q][c]) for q in common]
            agreement[c] = {"n": len(common), "pct_agreement": _pct(sum(x == y for x, y in zip(xs, ys)), len(common)),
                            "kappa": _round(cohen_kappa(xs, ys), 3)}
        common = [q for q in a if q in b and a[q]["rater_type"] and b[q]["rater_type"]]
        xs, ys = [a[q]["rater_type"] for q in common], [b[q]["rater_type"] for q in common]
        agreement["question_type"] = {"n": len(common), "pct_agreement": _pct(sum(x == y for x, y in zip(xs, ys)), len(common)),
                                      "kappa": _round(cohen_kappa(xs, ys), 3)}
        common_l = [l for l in lr[pair[0]["id"]] if l in lr[pair[1]["id"]]]
        diffs = [abs(lr[pair[0]["id"]][l] - lr[pair[1]["id"]][l]) for l in common_l]
        agreement["link_score"] = {"n": len(diffs), "mean_abs_diff": _round(mean(diffs)) if diffs else None,
                                   "pct_within_1": _pct(sum(d <= 1 for d in diffs), len(diffs))}

    # ---- type distribution
    llm_counts = Counter(q["llm_type"] for q in questions)
    rater_counts = Counter(v["rater_type"] for r in raters for v in qr[r["id"]].values() if v["rater_type"])
    def dist(counter: Counter) -> dict:
        total = sum(counter.values())
        return {t: {"count": counter.get(t, 0), "pct": _pct(counter.get(t, 0), total)} for t in TYPES}

    # ---- links by scope (scores pooled over raters)
    link_stats = {}
    for scope in ("within", "cross"):
        ids = {l["id"] for l in links if l["scope"] == scope}
        scores = [s for r in raters for lid, s in lr[r["id"]].items() if lid in ids]
        link_stats[scope] = {"proposed": len(ids), "n_scores": len(scores),
                             "mean": _round(mean(scores)) if scores else None,
                             "median": median(scores) if scores else None,
                             "distribution": {str(k): scores.count(k) for k in range(1, 6)}}

    coverage = {
        "chapters": conn.execute("SELECT COUNT(*) FROM chapters WHERE pack_id=?", (pack_id,)).fetchone()[0],
        "topics": conn.execute("SELECT COUNT(*) FROM topics t JOIN chapters c ON c.id=t.chapter_id WHERE c.pack_id=? AND t.selected=1", (pack_id,)).fetchone()[0],
        "questions": len(questions), "links": len(links),
        "topics_per_chapter": [dict(r) for r in conn.execute(
            "SELECT c.title, COUNT(t.id) AS topics FROM chapters c LEFT JOIN topics t ON t.chapter_id=c.id AND t.selected=1 "
            "WHERE c.pack_id=? GROUP BY c.id ORDER BY c.order_idx", (pack_id,))],
    }
    rd = dist(rater_counts)
    return {
        "pack": dict(pack) if pack else None, "raters": [r["name"] for r in raters],
        "questions": {"per_rater": per_rater, "both_yes": both,
                      "type_llm": dist(llm_counts), "type_rater": rd},
        "links": link_stats, "agreement": agreement, "coverage": coverage,
        "hypothesis": hypothesis(both, rd, link_stats),
    }


def hypothesis(both: dict, rater_dist: dict, link_stats: dict) -> list[dict]:
    th = config.THRESHOLDS
    why_how = None
    if rater_dist["why"]["pct"] is not None:
        why_how = round(rater_dist["why"]["pct"] + rater_dist["how"]["pct"], 1)
    def row(part, metric, value, op, threshold):
        if value is None:
            verdict = "no data"
        else:
            verdict = "supported" if (value >= threshold if op == ">=" else value <= threshold) else "not supported"
        return {"part": part, "metric": metric, "value": value, "op": op, "threshold": threshold, "verdict": verdict}
    return [
        row("Questions are mostly relevant", "% relevant (both raters)", both.get("pct_both_relevant"), ">=", th["relevant_both_min"]),
        row("Lean towards recall/definitions", "% recall (rater tags)", rater_dist["recall"]["pct"], ">=", th["recall_min"]),
        row("Few why/how questions", "% why + how (rater tags)", why_how, "<=", th["why_how_max"]),
        row("Few linking questions", "% linking (rater tags)", rater_dist["linking"]["pct"], "<=", th["linking_max"]),
        row("Links make sense within a chapter", "mean within score", link_stats["within"]["mean"], ">=", th["within_mean_min"]),
        row("Cross-chapter links feel random", "mean cross score", link_stats["cross"]["mean"], "<=", th["cross_mean_max"]),
    ]


CSV_COLUMNS = ["pack", "rater", "item_kind", "item_id", "chapter", "topic", "text", "llm_type", "rater_type",
               "relevant", "exam_like", "answerable", "link_scope", "link_score", "model", "prompt_version"]


def export_csv(conn: sqlite3.Connection, pack_id: int) -> str:
    pack = conn.execute("SELECT name, model, prompt_version FROM packs WHERE id=?", (pack_id,)).fetchone()
    out = io.StringIO()
    w = csv.DictWriter(out, CSV_COLUMNS)
    w.writeheader()
    base = {"pack": pack["name"], "model": pack["model"], "prompt_version": pack["prompt_version"]}
    for r in conn.execute(
            "SELECT r.name AS rater, q.id, q.text, q.llm_type, t.title AS topic, c.title AS chapter, "
            "qr.rater_type, qr.relevant, qr.exam_like, qr.answerable FROM question_ratings qr "
            "JOIN raters r ON r.id=qr.rater_id JOIN questions q ON q.id=qr.question_id "
            "JOIN topics t ON t.id=q.topic_id JOIN chapters c ON c.id=t.chapter_id WHERE r.pack_id=? ORDER BY r.id, q.id",
            (pack_id,)):
        w.writerow({**base, "rater": r["rater"], "item_kind": "question", "item_id": r["id"], "chapter": r["chapter"],
                    "topic": r["topic"], "text": r["text"], "llm_type": r["llm_type"], "rater_type": r["rater_type"],
                    "relevant": r["relevant"], "exam_like": r["exam_like"], "answerable": r["answerable"]})
    for r in conn.execute(
            "SELECT r.name AS rater, l.id, l.reason, l.scope, lr.score, ta.title AS ta, tb.title AS tb, "
            "ca.title AS ca, cb.title AS cb FROM link_ratings lr JOIN raters r ON r.id=lr.rater_id "
            "JOIN links l ON l.id=lr.link_id JOIN topics ta ON ta.id=l.source_topic_id "
            "JOIN topics tb ON tb.id=l.target_topic_id JOIN chapters ca ON ca.id=ta.chapter_id "
            "JOIN chapters cb ON cb.id=tb.chapter_id WHERE r.pack_id=? ORDER BY r.id, l.id", (pack_id,)):
        w.writerow({**base, "rater": r["rater"], "item_kind": "link", "item_id": r["id"],
                    "chapter": f"{r['ca']} | {r['cb']}", "topic": f"{r['ta']} | {r['tb']}", "text": r["reason"],
                    "link_scope": r["scope"], "link_score": r["score"]})
    return out.getvalue()
