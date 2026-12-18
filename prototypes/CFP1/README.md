# CFP 1 — Course pack → topic map → questions

Local prototype testing whether an LLM can turn a real course pack into topics, exam-like questions and topic links. Two raters score the output; the app computes the numbers that confirm or reject the hypothesis. See `CLAUDE.md` for the full spec.

## Run

```bash
# 1. Ollama (once)
brew install ollama            # or the Mac app from https://ollama.com
ollama pull qwen3:8b
ollama serve                   # skip if the Ollama app is already running

# 2. App
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
# open http://localhost:8000
```

Keep the Mac plugged in and awake while a pack is processing (several minutes with a local 8B model).

**Raters on their own laptops:** run with `--host 0.0.0.0`, find the Mac's IP (System Settings → Wi-Fi → Details) and open `http://<ip>:8000` on the same network.

## Configuration (environment variables)

| Variable | Default |
|---|---|
| `OLLAMA_URL` | `http://localhost:11434` |
| `OLLAMA_MODEL` | `qwen3:8b` |
| `OLLAMA_NUM_CTX` | `8192` |
| `OLLAMA_TEMPERATURE` | `0.3` |
| `MAX_TOPICS` | `3` (experiment mode: keep only the N most important topics per pack; `0` = no cap) |
| `SHOW_LINK_REASON_TO_RATERS` | `false` |
| `TH_RELEVANT_MIN`, `TH_RECALL_MIN`, `TH_WHY_HOW_MAX`, `TH_LINKING_MAX`, `TH_WITHIN_MEAN_MIN`, `TH_CROSS_MEAN_MAX` | 70, 50, 30, 10, 3.5, 2.5 |

**Set the hypothesis thresholds before rating starts.** Changing them afterwards biases the test.

## Using it

1. **Packs page:** build the upload list with **Add files**, **Add folder** or drag & drop (each pick is appended, so files can come from many folders; ✕ removes one), then upload. Watch progress. **Add files** on a pack card adds documents later: only the new files are processed; existing topics, questions and ratings are kept, and new links to old topics are proposed. If raters already exist, the rating set grows (raters see the new items when they resume), which changes the test set mid-rating, so avoid it once rating has started. A filename already in the pack is refused.
2. **Explore** (graph + list) is for the team only — it shows LLM question types and link scope. **Raters must not open it** before rating.
3. **Rate:** each rater opens `rate.html?pack=<id>` (the Rate button), enters their name, rates Part A (questions) then Part B (links). Ratings autosave; entering the same name resumes. Item order is shuffled per rater; LLM types, link scope and (by default) link reasons are hidden.
4. **Results:** metrics, Cohen's kappa, hypothesis verdicts and CSV export. Open only after both raters are done.

## Tests

```bash
pytest        # no real model calls; the LLM is mocked
python scripts/llm_smoke.py   # real call to Ollama
```

## Experiment mode (3 topics per pack)

With `MAX_TOPICS=3` (default) the pipeline still segments every chapter, then one LLM call ranks all topics by exam importance and keeps the best 3 (at most 2 from one chapter when the pack has several, so both within- and cross-chapter links can occur). Only those get questions (9 in total) and links. The other topics stay stored as candidates; when files are added, the best 3 across old and new topics are picked again (a topic that loses its place loses its questions and ratings). Packs made before this mode keep all their topics until re-run. The cap is recorded on every pack and shown on the Explore and Results pages.

Caveats for the report: the topic choice is an LLM decision and shapes which questions exist; 3 topics give at most 3 links, so link statistics are thin, and a single-chapter pack can only produce "within" links.

## Known limitations

- No OCR: scanned PDF pages are skipped with a warning. Old `.ppt` is not supported.
- A small local model tends to produce more recall questions than a large cloud model; the model and prompt version are stored on every pack and in the CSV, so mention them in the report.
- The question prompt is deliberately neutral (baseline). Tuned prompts must be added as a separate `PROMPT_VERSION`.
- Results are computed for the first two raters of a pack (agreement); per-rater and pooled rates cover all raters.
- No authentication; anyone on the network with the URL can rate or delete packs.
