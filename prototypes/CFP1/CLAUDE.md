# CFP 1 — "From my material": Course Pack → Topic Map → Questions

This file explains the prototype and how to build it. Read it fully before writing code.

---

## 1. Context

We are a student team in *Engineering of Innovative Software* (SDU). Our product idea is an **AI oral-exam examiner**: a student uploads their own course material, and an AI questions them aloud like a real examiner, with follow-ups, realistic pressure and feedback.

Before building voice, pressure or feedback, we need to know whether the **very first step works**: can an LLM turn a real course pack into a sensible structure of topics and exam-like questions? That is what this prototype tests. It is a **Critical Function Prototype (CFP)**: it isolates one function that the whole product depends on.

### The test

- **Setup:** An LLM receives a real course pack and produces a topic map with **3 questions per topic**. Two students rate every question as **relevant**, **exam-like** and **answerable**, and judge whether the **links between topics** make sense.
- **Expected result (our hypothesis, written before running it):** Questions are mostly relevant but lean towards recall and definitions. There are few "why" or "how" questions and few that link topics. Links make sense within a chapter but feel random across chapters.

The app must make it possible to **confirm or reject this hypothesis with numbers**, not impressions.

### What this prototype is NOT

- No voice, no speech recognition, no examiner conversation.
- No grading of student answers.
- No user accounts, no cloud deployment.
- Not a polished product. Clarity and correct data matter more than visual polish.

---

## 2. Decisions already made

| Topic | Decision |
|---|---|
| App type | Local web app, runs on a MacBook Air M3, 16 GB RAM |
| Backend | Python 3.11+, FastAPI, Uvicorn |
| Frontend | Plain HTML + CSS + vanilla JavaScript, no build step. Libraries from CDN only |
| LLM | Local model via **Ollama** (no paid API available) |
| Storage | SQLite (single file `data/app.db`) |
| Input formats | PDF (slides, books, articles), PowerPoint `.pptx`, Markdown `.md`, plain text `.txt` |
| Structure | Course pack → Chapters → Topics → 3 questions per topic, plus links between topics |
| Visuals | Obsidian-style force-directed graph **and** a structured list |
| Question rating | Yes/No on each of: relevant, exam-like, answerable |
| Link rating | 1–5 scale ("does this link make sense?") |
| Raters | Two students rate **separately** in the same app; they cannot see each other's ratings |

### Assumptions (team has not confirmed yet — easy to change, keep them configurable)

1. **Question types are tagged.** Each question gets a type: `recall`, `why`, `how`, `linking`. The LLM assigns a type, and **raters also assign a type blind** (without seeing the LLM's tag). This turns "leans towards recall" into counts.
2. **"Answerable" means answerable from the course material.** Raters can expand the source excerpt (e.g. "slides 4–11") under each question to check.
3. **Raters rate one after another on the same MacBook** by default. Optional: serve on the local network so they can use their own laptops at the same time (see section 11).

---

## 3. Key concepts

- **Course pack** — the set of files uploaded for one course.
- **Unit** — the smallest piece of extracted text: one PDF page, one slide, or one Markdown/text section. Each has a stable id like `F2-U14` (file 2, unit 14).
- **Chapter** — a structural group:
  - a `.pptx` file = one chapter
  - a PDF **with a table of contents/outline** and more than ~40 pages (a book) = one chapter per top-level outline entry
  - any other PDF (slides, article) = one chapter
  - a Markdown file = one chapter per top-level `#` heading, or one chapter if there are none
  - a `.txt` file = one chapter
- **Topic** — a **semantic** unit inside a chapter, found by the LLM. In a slide deck, one topic can span many consecutive slides (e.g. slides 4–11). In a book, one topic is usually the whole chapter, but a long chapter may contain several. Topics are always **contiguous ranges of units within one chapter**.
- **Link** — an edge between two topics, proposed by the LLM with a one-line reason. Classified automatically as:
  - `within` — both topics are in the same chapter
  - `cross` — topics are in different chapters

---

## 4. Ollama setup (do this first)

1. Install Ollama from https://ollama.com (Mac app) or `brew install ollama`.
2. Pull a model that fits 16 GB RAM. Recommended: a 7–8B instruct model. Check https://ollama.com/library for current versions; good families are **Qwen**, **Llama** and **Gemma**. Example:
   ```bash
   ollama pull qwen3:8b
   ```
3. Verify it works: `ollama run qwen3:8b "Say hi"`.
4. Ollama serves an HTTP API on `http://localhost:11434`.

### How the app calls Ollama

Use `POST /api/chat` with `stream: false`, a **JSON schema in `format`** (Ollama's structured outputs), and explicit options:

```json
{
  "model": "qwen3:8b",
  "messages": [{"role": "system", "content": "..."}, {"role": "user", "content": "..."}],
  "format": { "...JSON schema..." },
  "stream": false,
  "options": { "temperature": 0.3, "num_ctx": 8192 }
}
```

Important:
- **Always set `num_ctx`.** Ollama's default context window is small and silently truncates long prompts. Use 8192 by default (configurable).
- If the model has a "thinking" mode, disable it (Ollama supports `"think": false` on recent versions) to save time; check the installed Ollama version supports the flag and skip it if not.
- **Validate every response** with Pydantic even when using `format`. Retry once on invalid JSON, then fail that step with a clear error.
- All model settings live in one config (`app/config.py`), read from environment variables:
  `OLLAMA_URL`, `OLLAMA_MODEL`, `OLLAMA_NUM_CTX`, `OLLAMA_TEMPERATURE`. Swapping models must be a one-line change, so a cloud model can be compared later.

---

## 5. Project structure

```
cfp1/
├── CLAUDE.md
├── README.md                 # how to run, for teammates
├── requirements.txt
├── app/
│   ├── main.py               # FastAPI app, routes, static files
│   ├── config.py             # settings from env vars
│   ├── db.py                 # SQLite connection + schema creation
│   ├── models.py             # Pydantic models (API + LLM response schemas)
│   ├── llm.py                # Ollama client: chat_json(prompt, schema) with retry
│   ├── prompts.py            # ALL prompt templates, with a PROMPT_VERSION constant
│   ├── extract/
│   │   ├── pdf.py            # PyMuPDF: pages + outline
│   │   ├── pptx.py           # python-pptx: slide titles, text, speaker notes
│   │   ├── markdown.py       # split by headings
│   │   └── text.py
│   ├── pipeline/
│   │   ├── chapters.py       # files → chapters → units
│   │   ├── segment.py        # LLM: chapter units → topics
│   │   ├── questions.py      # LLM: topic → 3 questions (+ type)
│   │   ├── summarize.py      # LLM: topic → short summary
│   │   ├── links.py          # LLM: summaries → links
│   │   └── runner.py         # orchestrates steps, progress, background job
│   └── analysis.py           # metrics, agreement, CSV export
├── static/
│   ├── index.html            # pack list + upload
│   ├── pack.html             # graph + list view
│   ├── rate.html             # rating screens
│   ├── results.html          # metrics
│   ├── css/style.css
│   └── js/{api.js, graph.js, list.js, rate.js, results.js}
├── data/                     # app.db + uploaded files (gitignored)
└── tests/
    ├── fixtures/             # tiny sample PDF, pptx, md, txt
    └── test_*.py
```

### Dependencies (`requirements.txt`)

```
fastapi
uvicorn[standard]
python-multipart
httpx
pydantic
pymupdf
python-pptx
pytest
```

Frontend graph library from CDN: `force-graph` (https://unpkg.com/force-graph) — a canvas force-directed graph, close to Obsidian's graph view.

---

## 6. Data model (SQLite)

```sql
packs(id, name, created_at, status, error, model, prompt_version, num_ctx)
files(id, pack_id, filename, kind)                -- kind: pdf|pptx|md|txt
chapters(id, pack_id, file_id, title, order_idx)
units(id, chapter_id, ref, label, text)           -- ref "F2-U14", label "Slide 14" / "p. 37"
topics(id, chapter_id, title, summary, unit_start, unit_end, order_idx)
questions(id, topic_id, text, llm_type, order_idx) -- llm_type: recall|why|how|linking
links(id, pack_id, source_topic_id, target_topic_id, reason, scope)  -- scope: within|cross
raters(id, pack_id, name)
question_ratings(rater_id, question_id, relevant, exam_like, answerable, rater_type, updated_at)
link_ratings(rater_id, link_id, score, updated_at)  -- score 1..5
progress(pack_id, step, done, total, message)
```

Store `model`, `prompt_version` and `num_ctx` on every pack, so results are reproducible and reportable.

---

## 7. The pipeline

Runs as a **background job** after upload (FastAPI `BackgroundTasks` or a thread). A local 8B model is slow; a pack may take several minutes. The frontend polls a progress endpoint.

### Step 1 — Extract units

- **PDF** (PyMuPDF): `page.get_text()` per page → one unit per page. `doc.get_toc()` gives the outline for book chapter detection. If a page has almost no text (scanned PDF), record a warning; no OCR in this prototype.
- **PPTX** (python-pptx): one unit per slide = title + all text frames + table text + speaker notes. Old `.ppt` is not supported; tell the user to save as `.pptx` or PDF.
- **Markdown:** split into sections at headings; each section is a unit, top-level `#` headings define chapters.
- **TXT:** split into paragraphs grouped into ~1,500-character units.
- Clean whitespace, drop empty units, keep a human-readable `label` (e.g. "Slide 14", "p. 37").

### Step 2 — Chapters

Apply the rules in section 3. Chapter title = PDF outline title, Markdown heading, or filename.

### Step 3 — Segment chapters into topics (LLM)

Input: the chapter's units, each shown as `ref` + first ~400 characters. If a chapter has more than ~30 units, process it in overlapping windows of 30 units and merge.

Ask for **contiguous ranges** that each cover one coherent topic.

Response schema:
```json
{ "topics": [ { "title": "string", "start_ref": "F2-U4", "end_ref": "F2-U11" } ] }
```

Validation (do in code, never trust the model):
- refs exist and belong to this chapter
- ranges are contiguous, ordered, non-overlapping and cover every unit (fill gaps by extending the previous topic)
- **fallback:** if output is still invalid after one retry, split the chapter into fixed windows of ~8 units with titles taken from the first unit

Skip title/agenda/reference-list slides if the model marks them as such, but keep them inside the coverage.

### Step 4 — Generate questions (LLM)

One call per topic. Input: topic title + full text of its units, truncated to fit `num_ctx` (roughly 16,000 characters for 8192 tokens, leaving room for the prompt and answer).

Response schema:
```json
{ "questions": [ { "text": "string", "type": "recall|why|how|linking" } ] }
```
Exactly 3 questions (enforce with `minItems`/`maxItems`, and in code).

**Critical for validity:** the question prompt must be a **realistic, neutral prompt**, the kind the real product would plausibly use: "You are an examiner for an oral university exam. Write 3 questions a student could be asked about this topic, based only on the material." Do **not** add instructions like "include why and how questions" in the baseline. The hypothesis is about what the model does by default; a prompt tuned to avoid recall questions would invalidate the test. A tuned prompt can be added later as a separate, clearly labelled variant (`PROMPT_VERSION`).

The type definitions in the prompt (for tagging only):
- `recall` — asks to state, define or list something
- `why` — asks for a reason, justification or cause
- `how` — asks to explain a process, mechanism or application
- `linking` — asks to connect this topic with another concept or topic

### Step 5 — Summarize topics (LLM)

One call per topic: a 1–2 sentence summary (max ~40 words). Summaries let all topics fit into one context in step 6. Can be combined with step 4 in one call to save time.

### Step 6 — Propose links (LLM)

Input: list of all topics as `T<id> [chapter title] topic title: summary`.

Response schema:
```json
{ "links": [ { "source": "T3", "target": "T17", "reason": "string" } ] }
```

Instruct: propose links where understanding one topic genuinely helps understand the other; at most 4 links per topic; links may be within or across chapters.

Validation: ids exist, no self-links, deduplicate (A–B equals B–A), enforce the cap. Then compute `scope` in code (`within` / `cross`) from the chapter ids. **Never ask the model for the scope.**

If the topic list exceeds the context: batch by pairs of chapters, plus one pass within each chapter.

### Step 7 — Done

Set pack status `ready`. On any failure, set `error` with a readable message and keep partial results.

---

## 8. API

```
POST   /api/packs                     multipart: name + files[]   → {pack_id}; starts pipeline
GET    /api/packs                     list packs with status
GET    /api/packs/{id}/progress       {step, done, total, message, status}
GET    /api/packs/{id}                full structure: chapters → topics → questions, links
GET    /api/packs/{id}/graph          {nodes:[{id,title,chapter_id,chapter_title}], links:[{source,target,scope,reason}]}
GET    /api/units/{ref}               source text for an excerpt
POST   /api/packs/{id}/raters         {name} → {rater_id}
GET    /api/raters/{id}/items         questions + links to rate, in this rater's order, with existing ratings
PUT    /api/raters/{id}/questions/{qid}   {relevant, exam_like, answerable, rater_type}
PUT    /api/raters/{id}/links/{lid}       {score}
GET    /api/packs/{id}/results        metrics (section 10)
GET    /api/packs/{id}/export.csv     one row per rating
DELETE /api/packs/{id}
```

---

## 9. Frontend

Keep it simple and readable. Use one CSS file with CSS variables; must work in Safari and Chrome.

### `index.html` — Packs
- Upload form: pack name + multi-file picker (accept `.pdf,.pptx,.md,.txt`).
- List of packs with status; a progress bar while processing ("Generating questions: 12 / 31 topics").

### `pack.html` — Explore (two tabs)
- **Graph tab** (force-graph):
  - one node per topic, **coloured by chapter**, with a legend
  - `within` links as solid lines, `cross` links as dashed lines
  - hover shows topic title; click opens a side panel with chapter, topic, source range ("Slides 4–11"), the 3 questions with their LLM type, and its links with reasons
  - filter toggles: show within / cross links
- **List tab:** chapters → topics → questions, collapsible, with the source range and type badge per question.
- Show model name and prompt version at the top.

### `rate.html` — Rating
1. Rater enters their name (or picks it to resume). Ratings save immediately; leaving and returning is safe.
2. **Part A — Questions.** One card at a time:
   - question text, topic title, chapter title
   - a "Show source" toggle that reveals the unit text for the topic's range
   - three Yes/No toggles: **Relevant**, **Exam-like**, **Answerable from the material**
   - a type choice (recall / why / how / linking)
   - Back / Next, and a progress count ("23 / 93")
3. **Part B — Links.** One card at a time:
   - both topics with their chapter titles and summaries
   - question: "Does it make sense to connect these two topics?" with a 1–5 scale (1 = no sense, 5 = clearly makes sense)

**Blinding rules (important for a fair test):**
- Raters never see the other rater's answers or the results page while rating.
- Do **not** show the LLM's question type to raters.
- Do **not** show whether a link is within- or cross-chapter as a label (chapter titles are visible, which is fine).
- Do **not** show the LLM's link reason by default (it could persuade the rater). Add a config flag `SHOW_LINK_REASON_TO_RATERS=false`.
- **Shuffle** item order per rater (seeded by rater id) so within- and cross-chapter links are mixed and order effects even out.

### `results.html` — Results
Shows the metrics from section 10 with simple tables and bar charts (plain HTML/CSS bars are fine), plus a CSV export button.

---

## 10. Results and how they map to the hypothesis

### Metrics
**Questions** (per rater and combined):
- % Yes for relevant, exam-like, answerable
- % of questions where **both** raters said Yes
- type distribution: LLM tags vs rater tags (counts and %)

**Links:**
- mean and median score for `within` vs `cross`
- distribution of scores 1–5 for each scope
- number of within vs cross links proposed

**Agreement between raters:**
- percent agreement and **Cohen's kappa** for each Yes/No criterion
- for question types: percent agreement and Cohen's kappa
- for link scores: mean absolute difference and % of links within 1 point

**Coverage:** chapters, topics, questions and links counted; topics per chapter.

### Hypothesis check panel
Show each part of the expected result next to its measured value and a clear "supported / not supported" verdict, using thresholds that are **set before rating starts** and stored in config:

| Hypothesis part | Metric | Default threshold |
|---|---|---|
| Questions are mostly relevant | % relevant (both raters) | ≥ 70% |
| Lean towards recall/definitions | % recall (rater tags) | ≥ 50% |
| Few why/how questions | % why + how | ≤ 30% |
| Few linking questions | % linking | ≤ 10% |
| Links make sense within a chapter | mean within score | ≥ 3.5 |
| Cross-chapter links feel random | mean cross score | ≤ 2.5 |

The team can change these thresholds, but must do so **before** rating, otherwise the test is biased.

### CSV export
One row per rating: `pack, rater, item_kind (question|link), item_id, chapter(s), topic(s), text, llm_type, rater_type, relevant, exam_like, answerable, link_scope, link_score, model, prompt_version`.

---

## 11. Running

```bash
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
ollama serve            # if the Ollama app is not already running
uvicorn app.main:app --reload --port 8000
# open http://localhost:8000
```

**Optional, raters on their own laptops:** run with `--host 0.0.0.0`, find the Mac's local IP (System Settings → Wi-Fi → Details), and raters open `http://<ip>:8000` on the same network. macOS may ask to allow incoming connections.

Keep the Mac plugged in and prevent sleep while a pack is processing.

---

## 12. Build order (milestones)

Build and verify each step before moving on. Commit after each.

1. **Skeleton** — FastAPI serves `static/`, `/api/health` returns OK, SQLite schema is created on startup.
2. **Ollama client** — `llm.chat_json()` with schema, retry and validation; a test script generates JSON from a tiny prompt.
3. **Extraction** — all four formats produce units and chapters; unit tests with fixture files, including a PDF with an outline.
4. **Segmentation** — topics for one chapter, validated, with fallback; print results for a real slide deck and check by eye.
5. **Questions + summaries** — 3 questions per topic with types.
6. **Links** — link proposals, validation, scope computed in code.
7. **Runner + upload + progress** — full pipeline in background from the upload page.
8. **Explore views** — list tab first, then graph tab.
9. **Rating** — rater creation, blinding, shuffling, autosave, resume.
10. **Results** — metrics, kappa, hypothesis panel, CSV export.
11. **Polish & README** — run instructions for teammates, known limitations.

### Testing
- Unit tests: extractors, chapter rules, segmentation validation and gap-filling, link dedupe and scope, kappa calculation.
- Mock the Ollama client in tests (no real model calls in `pytest`).
- Manual end-to-end run with one real course pack before the actual test session.

---

## 13. Pitfalls to watch

- **Silent truncation** if `num_ctx` is not set. Always set it; log prompt length in characters.
- **Invented ids** in LLM output (refs or topic ids that don't exist). Always validate.
- **Scanned PDFs** have no text; warn instead of producing empty topics.
- **Slow runs:** log per-step timing; show it on the progress view.
- **Huge packs:** start the real test with a moderate pack (e.g. 2–4 lecture decks and one book chapter), otherwise a run can take very long on a laptop.
- **Model effect:** a small local model may produce more recall questions than a large cloud model. Record the model in every pack and mention this in the report.

---

## 14. Coding guidelines

- Small, readable functions; type hints everywhere; Pydantic models for all LLM responses.
- All prompts in `app/prompts.py` with a `PROMPT_VERSION` string; never inline prompts elsewhere.
- No secrets, no network calls except to the local Ollama.
- Handle errors with readable messages shown in the UI.
- Keep the frontend dependency-free except `force-graph` from CDN.
