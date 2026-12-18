#!/usr/bin/env python
"""CFP2 analysis: human labels vs chat-model labels.

Reads labels.xlsx: one row per answer, one column per judge. Columns prefixed
`human_` are the raters; chatgpt / gemini / claude are the models. No keys.

  python compare.py
"""
import sys
from collections import Counter, defaultdict
from itertools import combinations
from pathlib import Path

from sheet import LABELS, SHEET, is_judge, read_rows


def load(path: Path) -> tuple[dict, list[str], list[str], dict]:
    """{answer: {judge: label}}, human judges, model judges, {answer: easy|harder}."""
    _, rows = read_rows(path)
    by_id, levels = defaultdict(dict), {}
    for r in rows:
        levels[r["id"]] = r.get("level", "")
        for judge in (c for c in r if is_judge(c)):
            lab = (r[judge] or "").strip().lower()
            if not lab:
                continue
            if lab not in LABELS:
                sys.exit(f"{r['id']}/{judge}: '{lab}' is not one of {LABELS}")
            by_id[r["id"]][judge] = lab
    judges = sorted({j for v in by_id.values() for j in v})
    return (dict(by_id), [j for j in judges if j.startswith("human_")],
            [j for j in judges if not j.startswith("human_")], levels)


def majority(labels: list[str]) -> str | None:
    """Human consensus, or 'split' when the raters tie - itself a finding."""
    if not labels:
        return None
    top = Counter(labels).most_common()
    return "split" if len(top) > 1 and top[0][1] == top[1][1] else top[0][0]


def agreement(by_id: dict, a: str, b: str) -> tuple[float | None, int]:
    both = [(v[a], v[b]) for v in by_id.values() if a in v and b in v]
    if not both:
        return None, 0
    return sum(x == y for x, y in both) / len(both), len(both)


def overrated(by_id: dict, cons: dict, llms: list[str]) -> list[tuple[str, str, str]]:
    """(answer, model, human verdict) where humans heard shaky/weak but the model read solid.

    This is the claim under test: the transcript hides what made the answer shaky.
    """
    return [(i, m, cons[i]) for i in sorted(by_id) for m in llms
            if cons.get(i) in ("shaky", "weak") and by_id[i].get(m) == "solid"]


def main() -> None:
    if not SHEET.exists():
        sys.exit(f"no {SHEET.name} yet - record.py creates it with the first saved answer")
    by_id, humans, llms, levels = load(SHEET)
    if not by_id:
        sys.exit(f"{SHEET.name} has no labels yet - pick labels in the judge columns first")
    filled = sum(len(v) for v in by_id.values())
    print(f"{len(by_id)} answers, {len(humans)} human + {len(llms)} model judges, {filled} labels\n")

    if len(humans) > 1:
        print("human vs human (do the raters even agree?)")
        for a, b in combinations(humans, 2):
            pct, n = agreement(by_id, a, b)
            if pct is not None:
                print(f"  {a:9s} vs {b:9s}  {pct:5.0%}  (n={n})")
        print()

    cons = {i: majority([v[h] for h in humans if h in v]) for i, v in by_id.items()}
    splits = sorted(i for i, c in cons.items() if c == "split")
    print(f"human consensus: {len(by_id) - len(splits)}/{len(by_id)} agreed, "
          f"{len(splits)} split{' (' + ', '.join(splits) + ')' if splits else ''}\n")

    for m in llms:
        pairs = [(cons[i], by_id[i][m]) for i in by_id
                 if m in by_id[i] and cons[i] not in (None, "split")]
        if not pairs:
            print(f"{m}: no comparable labels yet\n")
            continue
        hit = sum(h == lab for h, lab in pairs)
        print(f"{m} vs human consensus: {hit}/{len(pairs)} = {hit / len(pairs):.0%}")
        print("        " + "".join(f"{lab:>7s}" for lab in LABELS) + "   <- model said")
        for h in LABELS:
            row = Counter(lab for hh, lab in pairs if hh == h)
            print(f"  {h:6s}" + "".join(f"{row.get(lab, 0):7d}" for lab in LABELS))
        print()

    hits = overrated(by_id, cons, llms)
    print("the claim: humans heard shaky/weak, a model read solid")
    for level in ("easy", "harder"):
        found = [h for h in hits if levels.get(h[0]) == level]
        print(f"  {level}: {len(found)}")
        for i, m, h in found:
            print(f"    {i:12s} human={h:6s} {m}=solid")
    print("\nAll models on the same answer -> the transcript lacks the signal."
          "\nOne model alone -> that model's quirk, not the modality.")


if __name__ == "__main__":
    main()
