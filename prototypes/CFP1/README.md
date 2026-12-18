# CFP 1: From my material

A question-generation prototype that tests the first step of the whole product. The student uploads their own course material, and a local LLM turns it into a topic map with three exam-like questions per topic and links between related topics. Students then rate the generated questions and links blind, without seeing the model's own labels.

## Idea

Our concept is an AI examiner that questions a student aloud on their own course material. Voice, pressure and feedback all depend on one step working first: getting sensible exam questions out of a real course pack. This prototype isolates that step.

The pipeline splits the uploaded files into chapters, asks the model to segment each chapter into topics, ranks all topics by exam importance and keeps the three most important. Each of those topics gets three questions, and the model proposes links between topics where understanding one helps with the other.

The question prompt is deliberately neutral, the kind of prompt the real product would plausibly use: "You are an examiner for an oral university exam. Write 3 questions a student could be asked about this topic, based only on the material." It is not tuned to avoid definition questions, because the test is about what the model does by default.

## What we want to test

Whether an LLM can turn a real course pack into questions that are relevant, exam-like and answerable from the material, and whether the links it proposes between topics make sense.

## What we expect

The questions are mostly relevant but lean towards recall and definitions. There are few "why" or "how" questions and few that connect topics. Links make sense within a chapter but feel random across chapters.

## Rating

Raters work through two parts in the app.

- **Questions:** each question is rated Yes or No on three criteria: **relevant**, **exam-like** and **answerable from the material**. A "Show source" toggle reveals the slides or pages the topic came from. The rater also tags the question type (recall, why, how or linking) without seeing the model's own tag.
- **Links:** each link between two topics is scored from 1 (no sense) to 5 (clearly makes sense).

To keep the test fair, item order is shuffled per rater. The model's question types, whether a link is within or across chapters, and the model's reason for a link are all hidden. Raters cannot see each other's answers.

The results page compares the measured values with the hypothesis, using thresholds that were fixed before rating began:

| Hypothesis part | Metric | Threshold |
|---|---|---|
| Questions are mostly relevant | % relevant (both raters) | at least 70% |
| Lean towards recall | % recall (rater tags) | at least 50% |
| Few why/how questions | % why + how | at most 30% |
| Few linking questions | % linking | at most 10% |
| Links make sense within a chapter | mean within-chapter score | at least 3.5 |
| Cross-chapter links feel random | mean cross-chapter score | at most 2.5 |

Agreement between raters is reported as Cohen's kappa, and all ratings can be exported as CSV.

## Implementation

Everything runs locally, so no course material leaves the machine. A FastAPI backend extracts text from PDF (PyMuPDF), PowerPoint `.pptx`, Markdown and plain text, and stores everything in SQLite. An Ollama-served 8B model (`qwen3:8b` by default) runs each pipeline step with a JSON schema for structured output, and every response is validated in code: ranges must cover the chapter, invented ids are rejected, and whether a link is within or across chapters is computed in code, never asked of the model. The pipeline runs in the background while the page shows progress.

The frontend is plain HTML and JavaScript with four pages:

- **Packs:** upload files and follow the progress.
- **Explore:** a topic graph (force-graph) and a list of chapters, topics and questions. This page is for the team only.
- **Rate:** the blind rating screens.
- **Results:** metrics, rater agreement, the hypothesis verdicts and CSV export.

The full specification is in `CLAUDE.md`.

## Requirements

- Python 3.11 or newer.
- [Ollama](https://ollama.com) with the `qwen3:8b` model (about 5 GB). Developed on a MacBook Air M3 with 16 GB RAM.
- A browser (Chrome or Safari).

## Run

```sh
# 1. Ollama (once)
brew install ollama            # or the Mac app from https://ollama.com
ollama pull qwen3:8b
ollama serve                   # skip if the Ollama app is already running

# 2. App
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

Open http://localhost:8000.

Processing a pack takes several minutes with a local 8B model, so keep the laptop plugged in and awake. To let raters use their own laptops, start the app with `--host 0.0.0.0` and have them open `http://<laptop-ip>:8000` on the same network.

## Configuration

Environment variables:

| Variable | Default |
|---|---|
| `OLLAMA_URL` | `http://localhost:11434` |
| `OLLAMA_MODEL` | `qwen3:8b` |
| `OLLAMA_NUM_CTX` | `8192` |
| `OLLAMA_TEMPERATURE` | `0.3` |
| `MAX_TOPICS` | `3` (topics kept per pack, `0` = no cap) |
| `SHOW_LINK_REASON_TO_RATERS` | `false` |
| `TH_RELEVANT_MIN`, `TH_RECALL_MIN`, `TH_WHY_HOW_MAX`, `TH_LINKING_MAX`, `TH_WITHIN_MEAN_MIN`, `TH_CROSS_MEAN_MAX` | `70`, `50`, `30`, `10`, `3.5`, `2.5` |

Set the hypothesis thresholds before rating starts. Changing them afterwards biases the test.

## Using it

1. **Upload** a course pack on the Packs page and wait until it is ready. Files can be added to a pack later, but avoid that once rating has started, because it changes the test set.
2. **Explore** the result as a team. Raters must not open this page before rating, since it shows the model's question types and link scopes.
3. **Rate:** each rater opens the Rate link, enters their name and rates the questions, then the links. Ratings save automatically, and entering the same name again resumes.
4. **Results:** open only after all raters are done.

The model, prompt version and topic cap are stored on every pack and shown on the Explore and Results pages.

## Tests

```sh
pytest                        # the LLM is mocked, no model calls
python scripts/llm_smoke.py   # one real call to Ollama
```

## Known limitations

- No OCR: scanned PDF pages are skipped with a warning. Old `.ppt` files are not supported.
- A small local model may produce more recall questions than a large cloud model.
- With three topics per pack there are at most three links, so link statistics are thin, and a pack with a single file can only produce within-chapter links.
- No authentication: anyone on the network with the URL can rate or delete packs.

## What the testers said

Six students rated the generated output. Artem facilitated, Miguel took notes and Jonathan observed.

- **The strongest prototype of the testing campaign.** It averaged 4.5 out of 5.
- **It saves work.** Compared with writing their own questions, the generated ones scored 4.3 out of 5.
- **Trust needs a source.** Trust in the questions as exam preparation was more moderate, at 3.8 out of 5. Three of six asked to see the slide or PDF passage each question came from.
- **Students want more than definitions.** Five of six wanted "how" and application questions, four wanted questions that connect topics, and only three valued definitions.

The hypothesis is mostly verified: generating questions from the student's own material is worth it, but each question should show where it came from, and the lean towards recall that we predicted is the weakness that matters most. Keeping only three topics per pack left too few cross-chapter links to judge whether they feel random.
