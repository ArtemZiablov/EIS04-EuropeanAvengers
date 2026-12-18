# CFP 2: Clear or not?

A labelling prototype that asks whether a transcript is enough to judge a spoken answer. Each student records answers to four questions from their own field. Three human raters label each answer from the audio alone, and three chat models (ChatGPT, Gemini and Claude) label the same answer from the transcript alone. The two sets of labels are then compared.

## Idea

An AI examiner that only reads a transcript loses everything that lives in the voice: pauses, hesitation, tone. This prototype checks how much that matters. The questions come from the CEP 2 question bank (`../CEP2/question-bank.md`, copied into `questions.json`) because they are open-ended. "When is it right to ship code you know is badly written?" has no canonical sentence to look up, so the grader cannot simply fact-check it.

Each field runs from easy to harder. The two easy questions are the controls and should mostly come back solid, showing that raters and models can agree. The two harder ones are where hesitation and fluent but wrong answers show up. Participants answer naturally, with no script, and should be genuinely unsure on at least one question. A confidently wrong answer is the most valuable recording.

## What we want to test

Two claims:

1. The model misses hesitation that only exists in the audio.
2. The model rates a fluent but wrong answer as good.

## What we expect

Humans agree on the extremes and disagree on the middle. The models miss hesitation that can only be heard and rate a shaky answer as solid.

## Scoring

Humans and models get the same rubric, word for word:

- **solid:** correct, and you could follow it first time
- **shaky:** partly right, or right but hard to follow
- **weak:** wrong, or too confused to assess

Each question also has a key in `questions.json`, so neither side is guessing what correct means. The key is presented as a guide, not a checklist (`KEY_GUIDE` in `rate.py`). Many keys ask for more than the question does, and when the key was stated as "A solid answer names ...", the models marked anything missing that extra point as shaky. Dropping the key is not the fix either, because it makes the models more lenient than the humans and pushes the result toward the hypothesis.

The models also give a one-line reason, which is where misjudgements get explained.

## Implementation

Everything except the model grading runs locally on the recording laptop. `record.py` serves a browser page for recording and labelling, and transcribes each saved answer in the background with Whisper `large-v3` on CPU, one answer at a time so the next question never waits. Grading is done by pasting a generated prompt into each chat model in the browser, so there are no API keys and no local LLM. Labels are written to `labels.xlsx`, and `compare.py` reads them back.

## Requirements

- Python with the packages in `requirements.txt`.
- A browser with microphone access.
- Excel or another `.xlsx` editor to read the labels sheet.

## Run

```sh
pip install -r requirements.txt
python record.py             # record, transcribe and label, all in the browser
python compare.py            # human vs model agreement and the claim list
python -m pytest test_cfp2.py
```

`record.py` opens http://127.0.0.1:8765 and listens on localhost only.

Optional, with the recorder stopped:

```sh
python rate.py --dry-run     # confirm transcripts are verbatim
python rate.py               # redo every transcript
python rate.py --prompts     # rebuild prompts only, after changing the rubric or a key
```

## Procedure

**Recording.** Enter the participant's name and field, then for each question: Record, Stop, listen back, then Save & next (or Re-take). Files are saved as `recordings/anna-jensen_sw-3.webm` for Anna Jensen, software engineering question 3. Saving over an existing answer asks first, and re-entering a name shows which answers are already saved. Never show the key to the participant. The recording screen shows only the question.

**Human rating.** Three raters listen to the audio only, with no transcript, and label independently with no discussion until all labels are in. Play the files in a different order per rater. The labelling page shows every judge's column, so raters use headphones, cover the other columns and fill in only their own. The key stays collapsed until someone opens it.

**Model rating.** Each answer has its own prompt in `prompts/`, and Copy prompt on the labelling page puts it on the clipboard. Paste each one into a fresh chat, so the model judges one answer in isolation, as the humans do. Pasting them all at once lets the model rank answers against each other, which is a different task. Whoever pastes the prompts sees the transcripts, so human raters finish their labels first.

## Data

`labels.xlsx` has one row per answer and one column per judge (`human_a`, `human_b`, `human_c`, `chatgpt`, `gemini`, `claude`), with the topic and full question next to each answer. Every judge cell is a `solid` / `shaky` / `weak` dropdown. The recorder prefills the rows, and a re-take clears that row's labels, since they belong to the old take. Extra columns such as `notes` are kept and ignored. `rate.py` only adds missing rows and never touches labels.

Keep the sheet closed in Excel while recording or labelling. Windows locks open files, so a label picked while it is open is refused, and a recording still saves but its row is skipped. The page says so in both cases.

`compare.py` prints human vs human agreement, a 3x3 confusion matrix per model against the human consensus, and the list that tests the claims: every answer where humans heard shaky or weak but a model read solid, split by easy and harder. With around 20 answers, kappa is not meaningful, so name the specific answers that split and why.

- All models miss the same answer: the transcript lacks the signal, and the hypothesis holds.
- Only one model misses it: that model's quirk, not the modality.
- No model misses anything: a transcript is enough here, which is also a result, and a cheaper one.

## Consent

These are recordings of real students. Before recording, tell each participant what is recorded, who hears it, and that transcripts are pasted into ChatGPT, Gemini and Claude. Free consumer tiers may retain or train on what is pasted, so get explicit agreement and drop the participant's prompts if they say no. `recordings/`, `transcripts.csv`, `prompts/` and `labels.xlsx` (which holds names next to grades) are gitignored. Share them inside the team, not through the repo.

## What the testers said

Six participants tested this prototype. Jonathan facilitated, Artem took notes and Miguel observed. The prototype averaged 4.2 out of 5.

- **The labels were credible.** Four of six said the label was about right, one slightly too generous and one slightly too harsh. Three said it reflected their uncertainty and three said partly. One participant was caught inventing an answer: "it caught me being shaky".
- **A bare label is not enough.** Four of six asked for the reasoning behind the label.
- **Three labels are too coarse.** "Shaky" covered too wide a range of answers, and the harsh label came from a partial but correct answer being treated as incomplete. The models were overall slightly stricter than the humans, probably because the rubric was tight.

The form only captured how students perceived the labels. The human vs model comparison on hesitation and fluent but wrong answers still needs its own analysis with `compare.py`.
