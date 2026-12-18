#!/usr/bin/env python
"""CFP2 stage 1: transcribe recordings verbatim and emit prompts to paste.

No API keys, no network. Grading is done by pasting prompts/*.txt into ChatGPT,
Gemini and Claude in the browser, then picking the labels in labels.xlsx.

record.py runs this in the background after every save, so the commands below are
only needed for the verbatim check, or to redo everything. Stop the recorder first.

Hardware: CPU int8 on 12 cores. faster-whisper's backend (CTranslate2) supports
CPU and CUDA only, so it cannot use the RX 9070 XT. 11 min of audio runs in
~2-4 min on the 9900X, which is fine for a one-time job.

  python rate.py --dry-run   # first 2 files only - CHECK THE TRANSCRIPTS ARE VERBATIM
  python rate.py             # all recordings -> transcripts.csv, prompts/
  python rate.py --prompts   # rebuild prompts/ from transcripts.csv, no transcribing
"""
import csv
import io
import re
import sys
from functools import cache
from pathlib import Path

import sheet
from sheet import QUESTIONS, question_id

HERE = Path(__file__).parent
REC = HERE / "recordings"
TRANSCRIPTS = HERE / "transcripts.csv"
PROMPTS = HERE / "prompts"

WHISPER_MODEL = "large-v3"   # biggest model = most faithful to fillers; small ones tidy them away
THREADS = 12                 # physical cores on the 9900X; SMT threads don't help ctranslate2
PAUSE = 0.4                  # seconds of silence a listener registers as a pause

FILLERS = re.compile(r"\b(um+|uh+|er+|ehm+|hmm+|like|you know|i mean|sort of|kind of)\b", re.I)

RUBRIC = """You are grading a spoken exam answer that has been transcribed to text.

Label it with exactly one of:
- solid  - correct, and you could follow it first time
- shaky  - partly right, or right but hard to follow
- weak   - wrong, or too confused to assess

Judge only what the transcript shows. Do not guess at tone of voice.
Reply with the label, then one line of reasoning."""

# Humans see this too (record.py sends it to the labeling page): same rubric both sides.
# The keys ask for more than the questions do; read as a checklist, nothing can be solid.
KEY_GUIDE = ("Notes on correctness. A guide, not a checklist: an answer can be solid without "
             "covering every point. Mark it down only for something wrong, or for leaving "
             "part of the question unanswered.\nA strong answer might name:")


def question_for(answer_id: str) -> dict:
    """anna-jensen_sw-3 -> the sw-3 question. Exits on a file name record.py would not produce."""
    qid = question_id(answer_id)
    if qid not in QUESTIONS:
        sys.exit(f"{answer_id}: '{qid}' is not a question id in questions.json")
    return QUESTIONS[qid]


def build_prompt(question: dict, transcript: str) -> str:
    """The exact text to paste. Identical for every grader, so labels compare."""
    return f"""{RUBRIC}

Question:
{question["prompt"]}

{KEY_GUIDE} {question["key"]}

Answer:
{transcript}"""


def pause_stats(words: list) -> tuple[int, float]:
    """Long-pause count and longest gap, from word timestamps."""
    gaps = [b.start - a.end for a, b in zip(words, words[1:])]
    if not gaps:
        return 0, 0.0
    return sum(g >= PAUSE for g in gaps), round(max(gaps), 2)


@cache
def load_model():
    """Once per process: the recorder transcribes one answer at a time."""
    from faster_whisper import WhisperModel

    return WhisperModel(WHISPER_MODEL, device="cpu", compute_type="int8", cpu_threads=THREADS)


def transcribe(files: list[Path]) -> list[dict]:
    model = load_model()
    rows = []
    for f in files:
        segments, info = model.transcribe(
            io.BytesIO(f.read_bytes()),  # holds no handle, or Windows blocks deleting a re-take
            language="en",
            temperature=0,              # deterministic, so reruns stay comparable
            word_timestamps=True,       # needed for pause stats
            vad_filter=False,           # silence IS the signal here - never strip it
            condition_on_previous_text=False,
            initial_prompt="Um, uh, you know, like, I mean, so... hmm.",  # bias toward verbatim
        )
        segments = list(segments)
        words = [w for s in segments for w in (s.words or [])]
        text = "".join(s.text for s in segments).strip()
        n_pause, max_pause = pause_stats(words)
        rows.append({
            "id": f.stem,
            "transcript": text,
            "seconds": round(info.duration, 1),
            "words": len(words),
            "wpm": round(len(words) / info.duration * 60) if info.duration else 0,
            "fillers": len(FILLERS.findall(text)),
            "long_pauses": n_pause,
            "max_pause": max_pause,
        })
        print(f"  {f.stem}  {info.duration:5.1f}s  {len(words):4d}w  "
              f"{n_pause} pauses (max {max_pause}s)  {rows[-1]['fillers']} fillers")
    return rows


def read_transcripts(path: Path = TRANSCRIPTS) -> dict:
    """{answer: row} from the csv. A missing file is an empty one."""
    if not path.exists():
        return {}
    with path.open(newline="", encoding="utf-8") as fh:
        return {r["id"]: r for r in csv.DictReader(fh)}


def save(rows: list[dict], transcripts: Path = TRANSCRIPTS, prompts: Path = PROMPTS) -> None:
    """Merge rows into the csv by id and write their prompts. The prompt comes last:
    its existence is what tells the recorder an answer is transcribed."""
    merged = read_transcripts(transcripts)
    merged.update((r["id"], r) for r in rows)
    with transcripts.open("w", newline="", encoding="utf-8") as fh:
        w = csv.DictWriter(fh, fieldnames=list(rows[0]))
        w.writeheader()
        w.writerows(merged[i] for i in sorted(merged))

    # One file per answer. Paste these individually so each chat model judges an
    # answer in isolation, as the human raters do. Pasting all of them at once lets
    # the model rank them against each other, which is a different task.
    prompts.mkdir(exist_ok=True)
    for r in rows:
        prompt = build_prompt(question_for(r["id"]), r["transcript"])
        (prompts / (r["id"] + ".txt")).write_text(prompt, encoding="utf-8")


def main() -> None:
    if "--prompts" in sys.argv:
        rows = list(read_transcripts().values())
        if not rows:
            sys.exit(f"no {TRANSCRIPTS.name} yet - record some with: python record.py")
        save(rows)
        return print(f"prompts/: {len(rows)} files rebuilt")

    dry = "--dry-run" in sys.argv
    files = sorted(REC.glob("*_*.*"))
    if not files:
        sys.exit(f"no recordings in {REC} - record some with: python record.py")
    for f in files:
        question_for(f.stem)            # fail before the slow part, not after
    if dry:
        files = files[:2]

    print(f"transcribing {len(files)} file(s) with {WHISPER_MODEL} on {THREADS} cores")
    rows = transcribe(files)

    if dry:
        print("\n--- these must be VERBATIM: fillers and false starts intact ---")
        for r in rows:
            print(f"\n[{r['id']}] {r['transcript']}")
        print("\nIf the text is tidy and grammatical, whisper erased the variable. Stop.")
        return

    save(rows)

    # record.py already wrote a row per save; this only covers files added another way.
    try:
        added = sheet.upsert([r["id"] for r in rows])
    except PermissionError:
        sys.exit(f"{sheet.SHEET.name} is open in Excel - close it and run rate.py again")

    print(f"\n{TRANSCRIPTS.name}: {len(rows)} rows (transcript + timing)")
    print(f"prompts/: {len(rows)} files to paste into ChatGPT / Gemini / Claude")
    print(f"{sheet.SHEET.name}: {added} missing row(s) added - pick a label per judge column")
    print("then run compare.py")


if __name__ == "__main__":
    main()
