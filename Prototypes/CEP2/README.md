# CEP 2: What the feedback says

A critical experience prototype about the last screen of an oral exam, not the exam itself. The participant answers four spoken questions in their own field and is then shown the same session written up in two ways. Card A is a single A to F grade. Card B rates each topic as solid, shaky or not yet, quotes the participant's own answer as the reason for each verdict, and ends with one thing to do next. The participant says which card they would rather have, and why.

## Idea

A student who is told they got a C learns what mark to expect but not what to revise. A student who is told that their answer on technical debt named the benefit and stopped before the cost knows exactly what to do next. Our assumption matrix had filed the A to F scale as incidental on that argument, so this prototype puts the two formats side by side and asks a participant to choose.

The exam part is deliberately thin. Only the feedback is under test, so everything before it exists to make the feedback feel earned.

## What we want to test

Whether per-topic feedback with evidence is more useful to a student than a grade, and whether the A to F grade really is incidental once evidence is on the table.

## What we expect

Participants prefer card B and act on it. They dispute judgements that arrive without evidence. Nobody finds the bare grade enough on its own.

## The two cards

| | Card A | Card B |
|---|---|---|
| Shows | One letter, on the A to F scale | One row per topic |
| Verdict | A single grade for the session | Solid, shaky or not yet, per topic |
| Reason | None | A quote of what the student said |
| Next step | None | One tip, naming the question to redo and the shape to redo it in |

Both cards describe the same session, so the only variable between them is the format.

The shape of the feedback is also held constant **between participants**: every pack has two solid verdicts, one shaky, one not yet, and the grade **C**. Same verdict spread, same length, same single tip, so the only thing that varies across the six sessions is which card the participant was given.

## Implementation

A React and TypeScript single-page application built with Vite. There is no backend, no model and no audio capture: the cards are written before the session and do not depend on a single word the participant says. The mic button starts a timer and an animated waveform, nothing more. That is the central design decision of the prototype, and the cost of it is in [Known limitation](#known-limitation).

Five packs of four questions, one per tester background: **software engineering, robotics, marketing, international business, international law**. Within a pack the questions run easy first, so the first two come back solid and give card B something positive to quote, and the last two are where the gaps show.

The four screens are routed by the URL hash, so the facilitator can jump straight to one:

1. **Choose** (`#choose`): pick the participant's field. Each card lists its four topics so the fit can be confirmed before starting. Double-click a card to start immediately.
2. **Session** (`#session`): one question at a time, read aloud by the browser's speech synthesis, with `Hear it again` and a `Read aloud on/off` toggle, a mic button with an elapsed-time readout, and `Next question` until the last question, where it becomes `Finish session`.
3. **Analyzing** (`#analyzing`): three staged messages over five seconds, skippable. Pure theatre, so the card does not appear the instant the participant stops talking.
4. **Feedback** (`#feedback`): the cards, with a `Card A / Card B / Both` switch. The protocol gives a participant one card at a time; `Both` opens them side by side for the debrief.

The chosen field is kept in `localStorage`, so a reload mid-session does not lose it. Deep-linking past the chooser without a field lands back on it. The styling follows the operating system's light and dark setting.

## Requirements

- Node 18 or newer, for Vite 5.
- A current browser. Chrome or Edge give the best speech-synthesis voices; without speech synthesis the question is still shown on screen and the read-aloud buttons are disabled.

## Run

```sh
npm install
npm run dev
```

Open the URL Vite prints, http://localhost:5173 by default.

A production build is `npm run build`, previewed with `npm run preview`.

## Where the content lives

Everything is in [`src/data/packs.ts`](./src/data/packs.ts), one `Pack` per field holding its four questions and, on each question, the `verdict` and `evidence` that card B will show, plus the pack's `tip` and `grade`. Editing a quote is a one-line change.

[`question-bank.md`](./question-bank.md) is the source these were drawn from. For each question it records what a solid answer sounds like, which is the facilitator's guide to rating a real answer the same way twice.

## Structure

```
src/
  App.tsx                   Hash routing between the four screens, field in localStorage
  data/packs.ts             The five packs: questions, verdicts, quotes, tip, grade
  components/
    ChooseScreen.tsx        Field picker, each pack showing its four topics
    SessionScreen.tsx       Question, speech synthesis, simulated recorder, progress
    AnalyzingScreen.tsx     Five seconds of staged messages, skippable
    FeedbackScreen.tsx      Card A / Card B / Both switch
    CardA.tsx               The bare grade and the A to F scale
    CardB.tsx               Per-topic verdict, the quoted answer, one tip
    ScrollArea.tsx          Shared scroll container for both cards
    icons.tsx               Inline SVG icons
  styles.css                Tokens, light and dark, and all screen styling
question-bank.md            Source questions and what a solid answer names
assets/Cards.png            The Figma frame the card layout follows
```

## Known limitation

The quotes on card B are written in advance, so they are not the participant's actual words. They were written to be plausible: hedged, partial, trailing off where a real weak answer would. But a participant may still say "that is not what I said". If that happens, note it: it is evidence about the card format, not a bug in the prototype. The alternative is capturing quotes live, which costs a second facilitator.

## What the testers said

Six participants tested this prototype. Miguel facilitated, Jonathan took notes and Artem observed. It scored 4.3 out of 5, the second-highest of the six prototypes.

- **Nobody wanted the grade alone, and almost nobody wanted evidence alone.** Five of six chose *both* cards, one chose card B, and no one chose card A. The first half confirms the hypothesis: a bare grade is not enough. The second half contradicts our own assumption matrix, where the A to F scale had been filed as incidental. One tester put it plainly: "It gives you the idea of the grade to expect and feedback on your answers so you could understand what to study more." The assumption had been scored on the wrong axis: a grade is a poor instruction and a good summary, and we had only tested it as an instruction.
- **The feedback stops one step short.** Four of six asked for something card B does not do: say *where* the answer was wrong and what a good answer would have contained. "Doesn't give the best possible answer at the evaluation step." A verdict plus a quote tells a student that an answer was thin; it does not tell them what the missing half was.
- **The format itself was liked.** Testers called the interface clean and easy, and the spoken session a realistic rehearsal that "makes you practice the phrasing and creation of the answers in real time". One valued getting the important information in one view, with "no extra steps".
- **Speaking is a barrier for some.** One tester disliked having to record themselves and asked for a written mode, on the grounds that they wanted to test their knowledge rather than their oral exam skills. Another found the questions vague and hard to answer if only one specific answer would be accepted.
- **Smaller requests.** A written transcript of the answers, a summary of what went well and what to improve, a difficulty mode, hints, more visual feedback, and dark mode, the last of these from a tester whose machine was in light mode.

The result screen that follows from this test keeps both formats in one view: the grade as a headline, the per-topic verdict with the student's own words below it, and the part this prototype did not have, namely where the answer fell short and what a full one contains.
