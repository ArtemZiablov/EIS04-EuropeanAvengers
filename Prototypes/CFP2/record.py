#!/usr/bin/env python
"""CFP2 recorder: a local page that records spoken answers into recordings/.

Every save also writes the answer's row in labels.xlsx (a re-take overwrites it)
and queues the answer for transcription. Once all of a participant's answers are
in, the page moves to /label, where the judges' labels are picked and the prompts
for the chat models are copied. Binds to localhost, which browsers treat as a secure origin, so
the microphone works without HTTPS.

  python record.py           # opens http://127.0.0.1:8765
"""
import json
import queue
import re
import sys
import threading
import unicodedata
import webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlparse

import rate
import sheet

HERE = Path(__file__).parent
REC = HERE / "recordings"
HOST, PORT = "127.0.0.1", 8765
MAX_BYTES = 50 * 1024 * 1024          # ~1h of opus; a 2-minute answer is ~1 MB
MAX_LABEL_BYTES = 1024
MAX_NAME = 40
SHEET_LOCK = threading.Lock()  # read-modify-write of labels.xlsx, one save at a time
JOBS = queue.Queue()           # answers waiting for the transcription worker
FAILED = {}                    # answer -> why its transcription failed
EXCEL_OPEN = f"{sheet.SHEET.name} is open in Excel - close it and try again"
EXT = {"audio/webm": "webm", "audio/ogg": "ogg", "audio/mp4": "m4a"}
PAGES = {"/": ("record.html", "text/html; charset=utf-8"),
         "/label": ("label.html", "text/html; charset=utf-8"),
         "/style.css": ("style.css", "text/css; charset=utf-8"),
         "/questions.json": ("questions.json", "application/json")}


def slug(name: str) -> str:
    """'Søren  Hansen' -> 'søren-hansen'. Letters and digits only, so it cannot escape REC
    and never contains the '_' that separates name from question id."""
    s = "-".join(re.findall(r"[^\W_]+", unicodedata.normalize("NFC", name).lower()))
    if not 0 < len(s) <= MAX_NAME:
        raise ValueError(f"enter a name of 1-{MAX_NAME} letters")
    return s


def stem(name: str, qid: str) -> str:
    """File stem, e.g. søren-hansen_sw-3."""
    if qid not in sheet.QUESTIONS:
        raise ValueError(f"unknown question id '{qid}'")
    return f"{slug(name)}_{qid}"


def existing(name):
    return sorted(REC.glob(name + ".*"))


def sheet_row(name: str) -> dict:
    """Overwrite the answer's row in labels.xlsx. The audio is already safe on disk,
    so a sheet failure is a warning, never a failed save."""
    try:
        with SHEET_LOCK:
            sheet.upsert([name], reset=True)
        return {}
    except PermissionError:
        msg = (f"{sheet.SHEET.name} is open in Excel, so its row was not updated. Close Excel; "
               "rate.py adds missing rows. If this was a re-take, clear the old labels by hand.")
    except Exception as e:                       # a corrupt sheet must not lose the recording
        msg = f"{sheet.SHEET.name} not updated: {e}"
    print("  warning: " + msg)
    return {"warning": msg}


def prompt_path(name: str) -> Path:
    return rate.PROMPTS / f"{name}.txt"


def parse_answer(answer_id: str) -> str:
    """Validate an answer id from a URL or body, through the same checks as a save."""
    name, _, qid = answer_id.partition("_")
    return stem(name, qid)


def status(s: str) -> dict:
    """A participant's questions: on disk, transcribed, and failed with the reason."""
    done = sorted({f.stem.split("_", 1)[1] for f in REC.glob(f"{s}_*.*")})
    return {"done": done,
            "transcribed": [q for q in done if prompt_path(f"{s}_{q}").exists()],
            "failed": {q: FAILED[f"{s}_{q}"] for q in done if f"{s}_{q}" in FAILED}}


def answers(s: str) -> dict:
    """Everything the labeling page shows for one participant."""
    with SHEET_LOCK:
        rows = {r["id"]: r for r in sheet.read_rows()[1]}
    out = []
    for qid in status(s)["done"]:
        i = f"{s}_{qid}"
        if qid in sheet.QUESTIONS:
            out.append({**sheet.QUESTIONS[qid], "id": i, "transcribed": prompt_path(i).exists(),
                        "labels": {j: rows.get(i, {}).get(j, "") for j in sheet.JUDGES}})
    return {"answers": out, "judges": sheet.JUDGES, "labels": sheet.LABELS,
            "key_guide": rate.KEY_GUIDE}


def transcribe_one(name: str) -> None:
    """Transcribe an answer, dropping the result if a re-take replaced it meanwhile."""
    files = existing(name)
    if not files:
        return
    seen = files[0].stat().st_mtime_ns
    rows = rate.transcribe(files)
    now = existing(name)
    if now == files and now[0].stat().st_mtime_ns == seen:
        rate.save(rows)
        FAILED.pop(name, None)


def transcribe_worker() -> None:
    """One answer at a time: Whisper takes every core. The audio is already safe on
    disk, so a failure is reported on the page and never stops the worker."""
    while True:
        name = JOBS.get()
        try:
            transcribe_one(name)
        except (Exception, SystemExit) as e:
            FAILED[name] = str(e)
            print(f"  transcription failed for {name}: {e}")


class Handler(BaseHTTPRequestHandler):
    def reply(self, code, body, ctype="application/json"):
        data = body if isinstance(body, bytes) else json.dumps(body).encode()
        self.send_response(code)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        try:
            self.wfile.write(data)
        except ConnectionError:              # the browser dropped a half-loaded audio file
            pass

    def do_GET(self):
        url = urlparse(self.path)
        if url.path in PAGES:
            fname, ctype = PAGES[url.path]
            return self.reply(200, (HERE / fname).read_bytes(), ctype)
        if url.path == "/status":
            # Which questions this participant already has on disk.
            try:
                s = slug(parse_qs(url.query).get("p", [""])[0])
            except ValueError as e:
                return self.reply(400, {"error": str(e)})
            return self.reply(200, status(s))
        if url.path == "/answers":
            try:
                return self.reply(200, answers(slug(parse_qs(url.query).get("p", [""])[0])))
            except ValueError as e:
                return self.reply(400, {"error": str(e)})
            except PermissionError:
                return self.reply(423, {"error": EXCEL_OPEN})
        if url.path in ("/audio", "/prompt"):
            try:
                name = parse_answer(parse_qs(url.query).get("id", [""])[0])
            except ValueError as e:
                return self.reply(400, {"error": str(e)})
            if url.path == "/prompt":
                f = prompt_path(name)
                if not f.exists():
                    return self.reply(404, {"error": "no transcript yet"})
                return self.reply(200, f.read_bytes(), "text/plain; charset=utf-8")
            files = existing(name)
            if not files:
                return self.reply(404, {"error": "no recording"})
            ctype = next(k for k, v in EXT.items() if v == files[0].suffix[1:])
            return self.reply(200, files[0].read_bytes(), ctype)
        self.reply(404, {"error": "not found"})

    def do_POST(self):
        url = urlparse(self.path)
        if url.path == "/label":
            return self.save_label()
        if url.path != "/save":
            return self.reply(404, {"error": "not found"})
        q = parse_qs(url.query)
        try:
            name = stem(q.get("p", [""])[0], q.get("q", [""])[0])
        except ValueError as e:
            return self.reply(400, {"error": str(e)})

        ctype = self.headers.get("Content-Type", "").split(";")[0].strip()
        ext = EXT.get(ctype)
        if not ext:
            return self.reply(415, {"error": f"unsupported audio type '{ctype}'"})
        size = int(self.headers.get("Content-Length") or 0)
        if not 0 < size <= MAX_BYTES:
            return self.reply(413, {"error": "recording is empty or too large"})

        old = existing(name)
        if old and q.get("overwrite", [""])[0] != "1":
            return self.reply(409, {"error": f"{old[0].name} already exists"})

        body = self.rfile.read(size)
        REC.mkdir(exist_ok=True)
        prompt_path(name).unlink(missing_ok=True)   # its transcript was of the old take
        FAILED.pop(name, None)
        for f in old:                        # a re-take may change the extension
            f.unlink()
        out = REC / f"{name}.{ext}"
        out.write_bytes(body)
        print(f"  saved {out.name}  {len(body) / 1024:.0f} KB")
        JOBS.put(name)
        self.reply(200, {"saved": out.name, **sheet_row(name)})

    def save_label(self):
        # JSON only: browsers preflight that, so another site cannot post here.
        if self.headers.get("Content-Type", "").split(";")[0].strip() != "application/json":
            return self.reply(415, {"error": "expected application/json"})
        size = int(self.headers.get("Content-Length") or 0)
        if not 0 < size <= MAX_LABEL_BYTES:
            return self.reply(413, {"error": "label is empty or too large"})
        try:
            body = json.loads(self.rfile.read(size))
            name = parse_answer(body["id"])
            if not existing(name):
                return self.reply(404, {"error": "no recording"})
            with SHEET_LOCK:
                sheet.set_label(name, body["judge"], body["label"])
        except (ValueError, KeyError, TypeError, AttributeError) as e:
            return self.reply(400, {"error": f"bad label: {e}"})
        except PermissionError:
            return self.reply(423, {"error": EXCEL_OPEN})
        self.reply(200, {"saved": True})

    def log_message(self, *args):            # keep the console to save lines only
        pass


def main():
    try:
        server = ThreadingHTTPServer((HOST, PORT), Handler)
    except OSError as e:
        sys.exit(f"cannot listen on {HOST}:{PORT} ({e}) - is the recorder already running?")
    url = f"http://{HOST}:{PORT}/"
    print(f"recorder on {url}  -> {REC}\nCtrl+C to stop")
    for f in sorted(REC.glob("*_*.*")):      # anything an earlier run did not get to
        if not prompt_path(f.stem).exists():
            JOBS.put(f.stem)
    threading.Thread(target=transcribe_worker, daemon=True).start()
    webbrowser.open(url)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nstopped")


if __name__ == "__main__":
    main()
