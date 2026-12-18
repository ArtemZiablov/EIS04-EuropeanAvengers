# CEP 1: The TTS examiner

A spoken-exam prototype where a basic text-to-speech voice asks the questions and a hidden teammate picks every next line (Wizard of Oz). Each student does two sessions. In session A the questions come from a fixed list. In session B the examiner adapts: after a weak answer it asks up to two follow-ups, and after a strong one it moves to a related topic.

## Idea

The participant sees only a pulsing "examiner" on an external monitor that speaks each line aloud. Nothing on that screen hints that a person is choosing the lines. The wizard sits in the same room, behind the participant or a divider, listens to the answers and drives the examiner from a console on the laptop. Hotkeys keep the keyboard quiet, since one key press is enough for almost every line.

Both sessions stop after four main questions. Follow-ups do not count towards that limit.

## What we want to test

Whether a synthetic voice creates real exam pressure, and whether an examiner that adapts to the answers feels more like a real exam and exposes more gaps than a fixed list.

The participant fills in a short questionnaire on the student window after each session. Every question maps to an expected result:

| Question | Expected result it tests |
|---|---|
| Pressure at the start / towards the end (1–5) | First-timers feel it most at the start, then settle |
| Pressure compared with a human examiner | Real pressure, but less than a human |
| Felt like a real oral exam (1–5) | B feels more like a real exam |
| Showed what you do not know yet (1–5) | B exposes more gaps |
| Kept asking about something you could not answer | Probing a blank student frustrates |
| *After session 2 only:* which session felt more real / showed more gaps | Direct A vs B comparison |

## What we expect

The synthetic voice should create real pressure, though less than a human examiner would. First-timers should feel it most at the start, then settle. Session B should feel more like a real exam and expose more gaps. Probing a student who has gone blank should frustrate them, so follow-ups need a cap and the next question should be easier.

## The two sessions

**A, fixed list.** The first four topics of the question set, in order. The wizard only decides when to move on. Answers are still rated so gaps can be counted for both sessions, but the ratings never change what comes next.

**B, adaptive.** After every answer the wizard rates it, and the console suggests the next line:

| Rating | Next step |
|---|---|
| **Strong** | A related topic not yet asked |
| **Weak** | Follow-up 1, then follow-up 2. After two the buttons lock and the next topic comes up |
| **Blank** | Depends on the setting chosen on the setup screen |

A blank answer can either be **probed like a weak answer** (the default, which lets us observe whether probing frustrates; logged as `probed_after_blank`) or **skipped to an easier question** (the fix the expected result proposes). Keep the setting the same for every participant.

The suggestion is only a suggestion. The wizard can click any topic or type any line. Both sessions say "Next question." before each main question after the first, so the transitions sound the same.

Odd-numbered participants (P01, P03…) do A first and even-numbered ones do B first. The second session for the same ID automatically gets the other mode and the other question set in the same field, so no answers leak between sessions.

## Scoring

After the questionnaire, so the result cannot colour the answers, the participant sees how they did. The result is built from the wizard's ratings, using the same words as the CEP 2 card:

| Rating of the main question | Verdict |
|---|---|
| Strong | **Solid** |
| Weak | **Shaky** |
| Blank, but a follow-up got a strong or weak answer | **Shaky** |
| Blank, and no follow-up helped | **Not yet** |

Solid counts as 2, Shaky as 1 and Not yet as 0, shown as a percentage: *well prepared* from 75 %, *getting there* from 40 %, otherwise *needs more work*. Every topic that was not solid shows its *listen for* line as "A strong answer covers", so the participant learns what they missed. There is no A–F grade, because whether a grade matters is what CEP 2 tests.

Unrated main questions are left out of the result, and the *End session* confirmation says how many there are.

## Implementation

A React and TypeScript app built with Vite, opened in two windows: the wizard console at `/` and the student window at `/#student`. The windows talk through a small WebSocket relay in `server.js`, which forwards every message to every other connected window. Because of the relay, the student window can also run on a second device, for example through a Cloudflare tunnel. Every line is spoken with the browser's speech synthesis, and the student window reports back when speech starts and stops.

The question bank is in `src/data/bank.ts`. It has six fields: the five from CEP 2 plus Population studies, which is only in CEP 1. Each field has two sets of six topics with the same shape (easy, easy, hard, hard, easy, hard), so either set can run in either session and session A always asks two easy and two hard topics. Each topic has the question, two follow-ups that each take a smaller step, a *listen for* line for the wizard (never spoken) and its related topics. The spoken lines around the questions are in `src/data/lines.ts`, and the questionnaire is in `src/questionnaire.ts`.

## Requirements

- Docker, or Node.js 22 for running without Docker.
- Chrome or Edge, which are needed for consistent speech synthesis voices.
- An external monitor facing the participant.

## Run

```sh
docker compose up --build
```

Open http://localhost:8787.

For development, run the relay and the Vite dev server side by side:

```sh
npm install
node server.js   # relay on port 8787
npm run dev      # app, proxies /relay to the relay
```

### Running a participant

1. Click **Open student window**, drag it to the external monitor and have the participant press **I'm ready**. That click allows the page to speak and makes it full screen. The topbar chip turns green.
2. On the setup screen, enter the participant ID. Mode and question set fill in by themselves.
3. Pick the participant's own field, choose a voice and press **Test on student window**.
4. Press **Start session**, then **Enter** to say the introduction and **Enter** again for each next step.
5. **End session** says the closing line, and the student window shows the questionnaire. The answers come back to the console by themselves, and the participant then sees their result.

Plan roughly six to eight minutes per session, with a short break in between.

### Console keys

| Key | Action |
|---|---|
| `Enter` / `N` | Say the suggested next line |
| `1` `2` `3` | Rate the last answer: Strong / Weak / Blank |
| `F` | Next follow-up for the current topic (session B) |
| `R` | Repeat the last question |
| `Esc` | Stop speaking |
| `T` `O` `C` `M` `A` `L` | Take your time · Okay · Please continue · Let's move on · Please answer out loud · Speak louder |

Anything typed into the *line* box is spoken. Anything typed into the *note* box goes only into the log, for what the transcript will not show: long pauses, sighs, laughing, "I don't know".

## Configuration

The relay listens on port 8787. When running `server.js` directly, set `PORT` to change it. With Docker, change the port mapping in `compose.yaml`.

Voice, speech rate and the after-blank behaviour are chosen on the setup screen. Use one plain, slightly robotic voice for every participant, since voices differ per machine.

## Data

Everything is kept in the wizard window's `localStorage`, so a reload mid-session loses nothing. Export after every testing day, because clearing browser data deletes the sessions. The setup screen exports:

- **Summary CSV:** one row per finished session, with the setup, counts from the log (`main_questions`, `follow_ups`, `strong`, `weak`, `blank`, `gaps`, `probed_after_blank`, `duration_s`), what the participant was shown (`solid`, `shaky`, `not_yet`, `score_pct`) and the questionnaire as `q_*` columns.
- **Events CSV:** one row per event with timestamps: every spoken line, when speech started and ended, and every rating and note. The gap between a `speech-end` and the next line is roughly how long the participant had the floor.
- **JSON:** the full records.

## What the testers said

Six participants ran both sessions, with the order counterbalanced. Aljaz facilitated, Jeremy took notes and Leo played the wizard. The prototype averaged 4.2 out of 5.

- **The adaptive session won clearly.** Five of six preferred session B, describing the follow-ups as showing them what they did not know and as a conversation that was going somewhere.
- **The voice did not create pressure.** One participant felt none at all, and another found the machine less intimidating than a person.
- **Requests clustered tightly.** Participants asked to see the question on screen while it is spoken, to get a transcript, to hear a more natural voice, and for the examiner to react to an answer instead of moving silently on.

Adaptive follow-ups are therefore worth keeping in the main concept, but a synthetic voice on its own does not reproduce exam pressure. The prototype works better as a safe practice space than as an exam simulation.
