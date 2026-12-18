"""FastAPI app: routes and static files."""
import logging
import shutil
import threading
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request, File, Form, HTTPException, UploadFile
from fastapi.responses import Response
from fastapi.staticfiles import StaticFiles

from app import analysis, config, db, prompts
from app.pipeline import chapters as chapters_mod
from app.pipeline.runner import add_files_pipeline, rerun_pipeline, reset_for_rerun, run_pipeline
from app.rating import router as rating_router

logging.basicConfig(level=logging.INFO, format="%(levelname)s %(name)s: %(message)s")


@asynccontextmanager
async def lifespan(_: FastAPI):
    db.init_db()
    yield


app = FastAPI(title="CFP1", lifespan=lifespan)
app.include_router(rating_router)


def query(sql: str, params: tuple = ()) -> list[dict]:
    conn = db.connect()
    try:
        return [dict(r) for r in conn.execute(sql, params).fetchall()]
    finally:
        conn.close()


def one(sql: str, params: tuple = ()) -> dict | None:
    rows = query(sql, params)
    return rows[0] if rows else None


@app.middleware("http")
async def no_cache_static(request: Request, call_next):
    """Browsers heuristically cache JS/CSS; during development always revalidate."""
    response = await call_next(request)
    if not request.url.path.startswith("/api/"):
        response.headers["Cache-Control"] = "no-cache"
    return response


@app.get("/api/health")
def health() -> dict:
    return {"status": "ok", "model": config.OLLAMA_MODEL}


@app.post("/api/packs")
async def create_pack(name: str = Form(...), files: list[UploadFile] = File(...)) -> dict:
    if not files:
        raise HTTPException(400, "Upload at least one file.")
    for f in files:
        try:
            chapters_mod.kind_of(f.filename or "")
        except chapters_mod.UnsupportedFile as e:
            raise HTTPException(400, str(e))
    conn = db.connect()
    try:
        pack_id = conn.execute("INSERT INTO packs(name, status, model, prompt_version, num_ctx, max_topics) "
                               "VALUES (?,?,?,?,?,?)",
                               (name.strip() or "Untitled", "processing", config.OLLAMA_MODEL,
                                prompts.PROMPT_VERSION, config.OLLAMA_NUM_CTX, config.MAX_TOPICS)).lastrowid
        conn.execute("INSERT INTO progress(pack_id, step, done, total, message) VALUES (?,?,?,?,?)",
                     (pack_id, "queued", 0, 1, "Queued"))
        conn.commit()
    finally:
        conn.close()
    folder = config.UPLOAD_DIR / str(pack_id)
    folder.mkdir(parents=True, exist_ok=True)
    saved = []
    for i, f in enumerate(files, start=1):
        dest = folder / f"{i}_{f.filename.replace('/', '_')}"
        dest.write_bytes(await f.read())
        saved.append((f.filename, dest))
    threading.Thread(target=run_pipeline, args=(pack_id, saved), daemon=True).start()
    return {"pack_id": pack_id}


@app.post("/api/packs/{pack_id}/files")
async def add_files(pack_id: int, files: list[UploadFile] = File(...)) -> dict:
    pack = one("SELECT status FROM packs WHERE id=?", (pack_id,))
    if not pack:
        raise HTTPException(404, "Pack not found")
    if pack["status"] == "processing":
        raise HTTPException(409, "Pack is still processing. Try again when it is ready.")
    existing = {r["filename"] for r in query("SELECT filename FROM files WHERE pack_id=?", (pack_id,))}
    names = [f.filename or "" for f in files]
    for name in names:
        try:
            chapters_mod.kind_of(name)
        except chapters_mod.UnsupportedFile as e:
            raise HTTPException(400, str(e))
    dupes = sorted({n for n in names if n in existing} | {n for n in names if names.count(n) > 1})
    if dupes:
        raise HTTPException(400, "Already in this pack (rename or remove): " + ", ".join(dupes))
    folder = config.UPLOAD_DIR / str(pack_id)
    folder.mkdir(parents=True, exist_ok=True)
    start = len(list(folder.iterdir())) + 1
    saved = []
    for i, f in enumerate(files):
        dest = folder / f"{start + i}_{f.filename.replace('/', '_')}"
        dest.write_bytes(await f.read())
        saved.append((f.filename, dest))
    conn = db.connect()
    try:
        conn.execute("UPDATE packs SET status='processing', error=NULL WHERE id=?", (pack_id,))
        conn.execute("INSERT INTO progress(pack_id, step, done, total, message) VALUES (?,?,?,?,?) "
                     "ON CONFLICT(pack_id) DO UPDATE SET step=excluded.step, done=0, total=1, message=excluded.message",
                     (pack_id, "queued", 0, 1, "Queued (adding files)"))
        conn.commit()
    finally:
        conn.close()
    threading.Thread(target=add_files_pipeline, args=(pack_id, saved), daemon=True).start()
    return {"ok": True, "added": len(saved)}


@app.get("/api/packs")
def list_packs() -> list[dict]:
    return query("SELECT p.id, p.name, p.created_at, p.status, p.error, p.model, p.prompt_version, "
                 "g.step, g.done, g.total, g.message FROM packs p LEFT JOIN progress g ON g.pack_id=p.id "
                 "ORDER BY p.id DESC")


@app.get("/api/packs/{pack_id}/progress")
def progress(pack_id: int) -> dict:
    row = one("SELECT p.status, p.error, g.step, g.done, g.total, g.message FROM packs p "
              "LEFT JOIN progress g ON g.pack_id=p.id WHERE p.id=?", (pack_id,))
    if not row:
        raise HTTPException(404, "Pack not found")
    return row


def _label(pack_id: int, ref: str) -> str:
    row = one("SELECT u.label FROM units u JOIN chapters c ON c.id=u.chapter_id WHERE u.ref=? AND c.pack_id=?",
              (ref, pack_id))
    return row["label"] if row else ref


@app.get("/api/packs/{pack_id}")
def get_pack(pack_id: int) -> dict:
    pack = one("SELECT id, name, status, error, model, prompt_version, num_ctx, max_topics FROM packs WHERE id=?", (pack_id,))
    if not pack:
        raise HTTPException(404, "Pack not found")
    labels = {r["ref"]: r["label"] for r in query(
        "SELECT u.ref, u.label FROM units u JOIN chapters c ON c.id=u.chapter_id WHERE c.pack_id=?", (pack_id,))}
    chapters = query("SELECT id, title, order_idx FROM chapters WHERE pack_id=? ORDER BY order_idx", (pack_id,))
    for ch in chapters:
        ch["topics"] = query("SELECT id, title, summary, unit_start, unit_end FROM topics WHERE chapter_id=? AND selected=1 "
                             "ORDER BY order_idx", (ch["id"],))
        for t in ch["topics"]:
            a, b = labels.get(t["unit_start"], t["unit_start"]), labels.get(t["unit_end"], t["unit_end"])
            t["source"] = a if a == b else f"{a} – {b}"
            t["questions"] = query("SELECT id, text, llm_type FROM questions WHERE topic_id=? ORDER BY order_idx",
                                   (t["id"],))
    chapters = [ch for ch in chapters if ch["topics"]]  # chapters whose topics were not selected are hidden
    links = query("SELECT id, source_topic_id, target_topic_id, reason, scope FROM links WHERE pack_id=?", (pack_id,))
    return {"pack": pack, "chapters": chapters, "links": links}


@app.get("/api/packs/{pack_id}/graph")
def graph(pack_id: int) -> dict:
    nodes = query("SELECT t.id, t.title, c.id AS chapter_id, c.title AS chapter_title FROM topics t "
                  "JOIN chapters c ON c.id=t.chapter_id WHERE c.pack_id=? AND t.selected=1 ORDER BY c.order_idx, t.order_idx",
                  (pack_id,))
    links = query("SELECT source_topic_id AS source, target_topic_id AS target, scope, reason FROM links "
                  "WHERE pack_id=?", (pack_id,))
    return {"nodes": nodes, "links": links}


@app.get("/api/units/{ref}")
def unit(ref: str, pack_id: int) -> dict:
    row = one("SELECT u.ref, u.label, u.text FROM units u JOIN chapters c ON c.id=u.chapter_id "
              "WHERE u.ref=? AND c.pack_id=?", (ref, pack_id))
    if not row:
        raise HTTPException(404, "Unit not found")
    return row


@app.get("/api/packs/{pack_id}/results")
def results(pack_id: int) -> dict:
    conn = db.connect()
    try:
        if not conn.execute("SELECT 1 FROM packs WHERE id=?", (pack_id,)).fetchone():
            raise HTTPException(404, "Pack not found")
        res = analysis.compute_results(conn, pack_id)
        res["thresholds"] = config.THRESHOLDS
        return res
    finally:
        conn.close()


@app.get("/api/packs/{pack_id}/export.csv")
def export_csv(pack_id: int) -> Response:
    conn = db.connect()
    try:
        if not conn.execute("SELECT 1 FROM packs WHERE id=?", (pack_id,)).fetchone():
            raise HTTPException(404, "Pack not found")
        data = analysis.export_csv(conn, pack_id)
    finally:
        conn.close()
    return Response(data, media_type="text/csv",
                    headers={"Content-Disposition": f'attachment; filename="pack_{pack_id}_ratings.csv"'})


@app.post("/api/packs/{pack_id}/rerun")
def rerun(pack_id: int, force: bool = False) -> dict:
    conn = db.connect()
    try:
        pack = conn.execute("SELECT status FROM packs WHERE id=?", (pack_id,)).fetchone()
        if not pack:
            raise HTTPException(404, "Pack not found")
        if pack["status"] == "processing":
            raise HTTPException(409, "Pack is still processing.")
        if not force and conn.execute("SELECT 1 FROM raters WHERE pack_id=?", (pack_id,)).fetchone():
            raise HTTPException(409, "This pack has raters; re-running deletes their ratings. Use force=true.")
        reset_for_rerun(conn, pack_id)
    finally:
        conn.close()
    threading.Thread(target=rerun_pipeline, args=(pack_id,), daemon=True).start()
    return {"ok": True}


@app.delete("/api/packs/{pack_id}")
def delete_pack(pack_id: int) -> dict:
    conn = db.connect()
    try:
        conn.execute("DELETE FROM packs WHERE id=?", (pack_id,))
        conn.commit()
    finally:
        conn.close()
    shutil.rmtree(config.UPLOAD_DIR / str(pack_id), ignore_errors=True)
    return {"ok": True}


config.STATIC_DIR.mkdir(exist_ok=True)
app.mount("/", StaticFiles(directory=config.STATIC_DIR, html=True), name="static")
