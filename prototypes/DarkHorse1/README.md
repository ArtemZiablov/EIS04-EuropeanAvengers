# Dark Horse 1: Argue against the AI

A spoken-exam prototype that reverses the roles. The student gives a list of topics and says how many of them to be tested on. For each topic the assistant reads out short, confident statements that contain one deliberate factual error. The student has to catch the mistake and argue against it aloud. Each response receives a grade from A to F with a one-sentence reason.

## Idea

In a normal oral exam the examiner asks and the student answers, so a student can sound fluent without really knowing the material. Here the student is the one who has to push back. A claim that sounds plausible but is wrong can only be rejected by someone who actually knows the topic.

Each statement is read aloud, and the student answers by speaking. The answer ends after 8 seconds of silence.

## What we want to test

Whether the willingness and ability to contradict a wrong claim is a reliable signal of how well a student knows a topic, independent of how fluently they speak.

## What we expect

Students with solid knowledge push back clearly and explain what is wrong. Students with superficial knowledge accept the false claim without objection. This difference is the confidence signal the prototype measures.

## Scoring

Each answer gets a confidence signal from 0 to 2, assigned by a local LLM. The LLM sees the topic, the statement, the known error and the transcript, and writes a one-sentence explanation addressed to the student.

| Signal | Meaning | Grade |
|---|---|---|
| 0 | Accepted without pushback | F |
| 1 | Some doubt, or part of the error caught, but imprecise | C |
| 2 | Clear and correct identification of an error | A |

The grade of a topic comes from the average signal over its statements: A from 1.8, B from 1.4, C from 1.0, D from 0.5, otherwise F.

## Implementation

Everything runs locally, so no recording leaves the machine. A FastAPI backend receives 16 kHz audio from the browser over a WebSocket and faster-whisper transcribes it. An Ollama-served 7B model (`qwen2.5:7b` by default) does two jobs:

1. **Statement generation.** The model first writes the true fact and only then changes one detail to produce the flawed statement. The output is checked in code and regenerated if the error is missing or the statement repeats an earlier one. Each statement is steered towards a different aspect of the topic.
2. **Evaluation.** The model compares the transcript with the known error and returns the signal and the explanation.

The frontend is plain HTML and JavaScript. Statements are spoken through browser speech synthesis and the text is shown on screen at the same time.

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

| Variable | Default | Description |
|---|---|---|
| `OLLAMA_MODEL` | `qwen2.5:7b` | LLM used for statement generation and evaluation |
| `WHISPER_MODEL` | `small` | Whisper model size |
| `WHISPER_DEVICE` | `cuda` | `cuda` or `cpu` |
| `WHISPER_COMPUTE_TYPE` | `int8_float16` | Whisper precision |
| `STATEMENTS_PER_TOPIC` | `2` | Number of flawed statements per topic |

The silence timeout (`SILENCE_TIMEOUT`, 8 seconds) is a constant in `app/session.py`.

## Data

Each session is saved to `data/sessions/<timestamp>.json`. For each topic the file holds every statement, the known error, the transcript, whether the error was detected, the signal, the grade and the explanation.

## Structure

```
app/
  main.py           FastAPI app: WebSocket endpoint, static files
  session.py        Session state machine, audio buffering, topic grades
  statement_gen.py  LLM prompt that generates the flawed statements
  scoring.py        LLM prompt that evaluates the student's pushback
  stt.py            faster-whisper wrapper (same as DarkHorse2)
  config.py         Settings from environment variables
static/
  index.html        UI: setup, exam and results
  style.css         Dark-mode styling
  app.js            WebSocket client, speech synthesis, silence detection
  recorder-worklet.js  AudioWorklet for 16 kHz PCM capture
```

## What the testers said

Six participants tested this prototype. Jeremy facilitated, Leo took notes and Aljaz observed. It was the lowest-rated prototype, at 3.2 out of 5, and grades matched the testers' knowledge at 3.3 out of 5. The problems were in the execution rather than in the idea.

- **The mistakes were too easy.** Five of six called them too obvious or easy, and one found them hard. This follows from a decision made before testing to make the errors easy to spot. Testers asked for harder statements that apply the theory to the course domain instead of general definitions. One also pointed out that a wrong statement hands the student a hint that a real exam would not give.
- **The idea itself was liked.** Testers said it "forces you to be more proactive", gives "a new way to think about the topics" and builds deeper knowledge through finding mistakes. One suggested it could be part of a preparation system or an exam.
- **The 8-second limit caused anxiety.** Two testers disliked it. One started answering before reading the question and missed part of it. They suggested letting the student read first and then press to start recording.
- **Grading and speech recognition were not trusted.** One tester said corrections were not heard correctly. Another said a correct answer in different words was marked wrong, because the AI expects one specific answer. The lowest rating came with the lowest grade-match score.

The reversed role is worth keeping, but only with subtler, domain-specific errors, a relaxed time limit and grading that accepts paraphrases. As it stands it fits better as a warm-up or preparation mode than as the core of the exam.
