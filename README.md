# Rehearsing the Moment of Answering

**An adaptive AI examiner for oral exam preparation**

Group 4 — *Engineering of Innovative Software*, University of Southern Denmark,
Faculty of Engineering, Odense. Autumn 2026.

Oral examinations are the default assessment format in many SDU programmes, and
for a large share of the international students who sit them they are also the
least familiar one. This project asked what a student actually needs in the week
before such an exam, and whether software can provide it. The answer we explored
is an assistant that turns a student's own course material into a spoken,
adaptive exam and closes with a verdict on how ready they are, backed by the
student's own words.

The work followed the design thinking process. Six prototypes were built and
each was tested with six participants, 36 test sessions in total.

## Repository contents

| Path | Contents |
| --- | --- |
| [`report/EIS04-report.pdf`](report/EIS04-report.pdf) | The final report |
| [`exercises/`](exercises/README.md) | The design thinking exercise documents, one folder per phase |
| [`prototypes/`](prototypes/) | The six prototypes, each with its own README |

## The six prototypes

| Prototype | What it tests | Avg. rating | Verdict |
| --- | --- | --- | --- |
| [CFP 1](prototypes/CFP1) From my material | Can an LLM turn a real course pack into exam-like questions and topic links? | 4.5 | Mostly verified |
| [CEP 2](prototypes/CEP2) What the feedback says | Does evidence-backed per-topic feedback beat a bare A–F grade? | 4.3 | Verified |
| [CEP 1](prototypes/CEP1) The TTS examiner | Does a voice create pressure, and do adaptive follow-ups beat a fixed list? | 4.2 | Verified for adaptivity, not for pressure |
| [CFP 2](prototypes/CFP2) Clear or not? | Can a model tell a clear spoken answer from a shaky one, from the transcript alone? | 4.2 | Partly verified |
| [Dark Horse 2](prototypes/DarkHorse2) No questions | Does free talking surface gaps without any probing? | 4.2 | Partly verified |
| [Dark Horse 1](prototypes/DarkHorse1) Argue against the AI | Does reversing the roles expose gaps? | 3.2 | Not verified |

Full test design, results and discussion are in the report; the raw responses
are in [`exercises/6-test/`](exercises/6-test).

## Running the prototypes

Each prototype is self-contained and documented in its own README. In short:

```sh
# CEP 1 and CEP 2 — React + Vite
cd prototypes/CEP1 && npm install && npm run dev

# CFP 1 — FastAPI, needs a local Ollama
cd prototypes/CFP1
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000

# CFP 2 — Python, browser-based recording and labelling
cd prototypes/CFP2 && pip install -r requirements.txt && python record.py

# Dark Horse 1 and Dark Horse 2 — Docker
cd prototypes/DarkHorse1 && docker compose up --build
```

CEP 1 and the Dark Horse prototypes can also be run with Docker; see their
READMEs for the relay, model and API key settings each one needs.

## Group members

| Name | E-mail |
| --- | --- |
| Aljaz Knific | alkni25@student.sdu.dk |
| Artem Ziablov | arzia25@student.sdu.dk |
| Jeremy Ramirez | jeram25@student.sdu.dk |
| Jonathan Brocksieper | jobro25@student.sdu.dk |
| Leonardo Zanoni | lezan25@student.sdu.dk |
| Miguel Aréjula Aísa | miare25@student.sdu.dk |

Individual contributions are listed in Section 7 of the report, and the use of
generative AI is declared in Section 8.
