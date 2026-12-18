# Dark Horse 2: No follow-up questions

A spoken-exam prototype that removes questioning altogether. The student gives a list of topics and says how many of them to be tested on. The assistant picks that many at random and asks the student to explain each one, then stays silent. There are no follow-up questions and no interruptions. Each answer receives a grade from A to F with a one-line reason.

## Idea

In a real oral exam, the examiner probes. A weak answer triggers a follow-up, and gaps are found by asking. This prototype breaks that rule on purpose. The student talks about a topic for roughly one minute, with a visible clock, and the system judges only what was said.

A topic ends after 6 seconds of silence, or when the student says "Proceed with the next topic".

## What we want to test

Whether structured questions and probing are actually needed, or whether free talking with topic switching is enough to expose what a student does not know.

## What we expect

Gaps should surface through unclear explanations and repetition rather than through follow-ups. A student with solid knowledge should fill the minute with substance, while one with shaky knowledge should circle, repeat themselves or run out of things to say early.

## Scoring

Each answer is scored in two parts.

- **Accuracy:** a local LLM rates the transcript from 0 to 100. It first lists factual errors and missing core ideas, then assigns the score and writes a one-sentence reason addressed to the student.
- **Time penalty:** applied in code, based on how far the answer is from the 1:00 target.
  - within 20 seconds of the target: no penalty
  - within 40 seconds: minus 5
  - more than 40 seconds: minus 10

The final score is accuracy minus penalty, converted to a grade: A from 90, B from 80, C from 70, D from 60, otherwise F.

## Implementation

Everything runs locally, so no recording leaves the machine. A FastAPI backend receives 16 kHz audio from the browser over a WebSocket, faster-whisper transcribes it and detects the stop phrase, and an Ollama-served 7B model (`qwen2.5:7b` by default) assesses each answer in the background. The frontend is plain HTML and JavaScript, with questions spoken through browser speech synthesis.

## Requirements

- Docker with the NVIDIA GPU runtime. On Windows, use Docker Desktop with the WSL 2 backend and an up-to-date NVIDIA driver.
- Chrome or Edge, which are needed for 16 kHz audio capture and speech synthesis.

## Run

```sh
docker compose up --build
```

Open http://localhost:8000.

The first start downloads the LLM and the Whisper model, around 5 GB in total. Both are kept in Docker volumes and reused on later starts.

## Configuration

Environment variables, set in the shell or in a `.env` file next to `compose.yaml`:

| Variable | Default |
|---|---|
| `OLLAMA_MODEL` | `qwen2.5:7b` |
| `WHISPER_MODEL` | `small` |
| `WHISPER_DEVICE` | `cuda` |
| `WHISPER_COMPUTE_TYPE` | `int8_float16` |

## Data

Each session is saved to `data/sessions/<timestamp>.json`. A file holds the transcript, duration, accuracy, penalty, score and grade for each topic.

## What the testers said

Six participants tested this prototype. Leo facilitated, Aljaz took notes and Jeremy observed.

- **The clock was the clearest success of the whole testing campaign.** It scored 4.8 out of 5 for clarity. One participant said it made them realise they were rambling too much.
- **The grade and its reason were too thin.** They scored 3.5 out of 5, with answers spread from 2 to 5, and the feedback was judged too thin to act on.
- **Free talking alone was not preferred.** Asked to choose between free talking and structured questions, two participants preferred structure, one preferred free talking and three called them complementary. Several suggested free talking first and probing afterwards.

Removing the questions therefore does not work on its own, but the timer earned its place and is worth keeping in the main concept.