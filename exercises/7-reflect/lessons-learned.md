# Lessons Learned: Prototype Evaluation (CFP, CEP, Dark Horse)

## 1. At a glance

| Prototype | What it is | Avg. rating (1–5) | Headline |
|---|---|---|---|
| **CFP 1** From my material | LLM builds a topic map + questions from the course pack | **4.5** | Strongest. Beats self-written questions (avg 4.3), trusted at 3.8/5. Needs source traceability and answers. |
| **CEP 2** What the feedback says | Grade card vs. per-topic card | **4.3** | Nobody wanted the grade alone. 5 of 6 want grade *and* rationale. |
| **CEP 1** TTS examiner | Static session A vs. adaptive session B | **4.2** | 5 of 6 prefer adaptive B. Follow-ups valued, but flow and reactions need work. |
| **CFP 2** Clear or not? | Humans + LLM label spoken answers | **4.2** | Labels feel about right (4/6). Missing *why*. Scale is too coarse. |
| **Dark Horse 2** No questions | Free talk, timer, graded afterwards | **4.2** | Clock is excellent (4.8/5 clarity). Useful for fluency, but people still want probing. |
| **Dark Horse 1** Student as examiner / spot the mistake | Student reacts to AI statements | **3.2** | Weakest. Mistakes were too obvious, 8 s limit causes anxiety, speech recognition missed corrections. |


---

## 2. Lessons per prototype

### CFP 1: From my material (avg 4.5; trust 3.8; vs. own questions 4.3)
**Expected:** relevant but recall-heavy questions, few "why/how", random cross-chapter links.

**What went well**
- Fast way to get a structured study guide ("efficiently make a study guide", "extracts all the topics").
- Familiar, intuitive interface (compared to NotebookLM). The topic map was liked for showing how concepts connect.
- Rating relevance of each question was seen as a useful feature.

**What did not go well**
- Source display is too minimal (3 of 6 asked to see the PDF or slide passage a question came from). The full/empty dots were unclear.
- One question was "too simple and almost answers itself" (Viola-Jones weak learners), i.e. a leading question.
- No model answers and no way to answer and be evaluated (2 of 6).
- One person found the source material not relevant.

**Expected vs. found**
- Students want *why* (4/6), *how/apply* (5/6) and *connecting topics* (4/6) most, and recall least (3/6). So the lack of deeper question types we predicted is exactly what matters.
- Relevance held up better than expected: 5 of 6 praised the questions or the topic extraction, and only 1 said the source material was not relevant.
- Beats writing questions yourself: 5 of 6 rated it 4 or higher against self-made questions (avg 4.3). Trust in the questions as exam preparation is more moderate (3.8/5, with one 3).

**Lessons**
- Question quality is acceptable, but *trust* depends on grounding. Show the exact source passage per question.
- Generate more why/how/link/applied questions. Check for leading questions.
- Offer a model answer or an answer-and-evaluate step.

---

### CFP 2: Clear or not? (avg 4.2)
**Expected:** humans agree on extremes, the LLM misses audible hesitation and over-rates fluent but wrong answers.

**What went well**
- Fast, and it coped with a noisy environment.
- 4/6 said the grade was about right; 3/6 said the AI reflected their uncertainty, 3/6 "partly".
- One user was caught inventing an answer ("it caught me being shaky"). Another linked their stutter when unsure to a weak label.
- Re-taking an answer and combined human + AI evaluation were liked.

**What did not go well**
- Labels come without reasoning (4/6 asked for feedback or an explanation).
- Three labels are too coarse. One person said a "shaky" label was too kind when all their answers were bad (the one "slightly too generous"). One said it was slightly too harsh because a *partial but correct* answer was treated as incomplete.

**Lessons**
- A bare label is not actionable. Add a one-line reason and the missing part.
- Handle partial answers explicitly, and consider a finer scale or sub-scores (correctness vs. clarity).
- Self-reported accuracy is weak evidence. Compare the LLM labels with the teammates' labels in the data (not in this sheet).
- The audio-signal point (pauses, hesitation) looks promising but is untested here.

---

### CEP 1: The TTS examiner (avg 4.2)
**Expected:** synthetic voice creates some pressure; B feels more like a real exam and exposes more gaps; follow-ups need a cap.

**What went well**
- **Session B preferred by 5 of 6.** Reasons: it goes deeper where you are unsure, feels like a conversation that is "going somewhere", has more related questions.
- Follow-ups: 2 said they "showed me what I don't know", 1 said they helped formulate answers, 2 felt "pushed/tested harder".
- Less intimidating than a person. One said they give better answers without the pressure.
- One person saw A as the first step and B for later, closer to the exam.

**What did not go well**
- Pressure was lower than we predicted. One person felt none, one found it "less intimidating". It works as a safe practice space more than an exam simulation.
- No reaction from the examiner, and no immediate correctness signal.
- Questions too broad (many schools of thought, no single correct answer) or too open.

**Requests:** question text visible on screen while spoken, a transcript, a speaking timer, adaptivity in A, tailoring to the specific exam, and immediate feedback.

**Lessons**
- Adaptive follow-ups are the main value. Keep them capped and well linked to the previous answer.
- Sequence matters: static first, adaptive when closer to the exam.
- Not tested in this data: first-timer nerves and the "blank student" frustration case.

---

### CEP 2: What the feedback says (avg 4.3)
**Expected:** students prefer card B (per-topic, evidence, tip) and dispute grades without evidence.

**What went well**
- Preference: **Both 5, Card B only 1, grade only 0.** Students want the score *and* the reasons.
- Clean, easy UI. The recorded oral format was seen as a realistic exam.

**What did not go well**
- Feedback does not say where the student was wrong, and does not give the best possible answer (4/6 asked for this or for clues).
- Vague questions are hard to answer if the model accepts only one answer.
- Recording is a barrier for some. One wants a written mode to test *knowledge*, not oral skill.
- Wanted: more visual feedback, a difficulty mode, a light/dark option.

**Lessons**
- The A–F grade is **not incidental**: students still want to know "what grade to expect". Keep it, but as a headline above per-topic evidence, not instead of it.
- Evidence (the student's own words), the correct answer and one tip are the core of useful feedback.
- Separate *content* from *delivery* feedback, since users want to test both independently.
- CFP 2 points the same way: a label or grade without reasoning cannot be trusted. 4 of 6 CFP 2 testers asked for the reasoning or fuller feedback behind the label, so the reason is what makes the judgement believable.

---

### Dark Horse 1: Student as examiner / spot the mistake (avg 3.2)
**What went well**
- Forces active, critical thinking ("forces you to be more proactive"), and finding mistakes builds deeper knowledge. Short and fast.
- Could fit well as part of a preparation system.

**What did not go well**
- **Mistakes too obvious/easy: 5 of 6.** Only 1 found them hard.
- The 8-second limit caused anxiety (2). One person missed part of the question because they started answering before reading it.
- Speech recognition did not hear corrections correctly (1). Correct answers phrased differently were marked wrong (1).
- A mistake in a statement hands the student a hint ("unnecessary help that wouldn't be there in a regular exam").
- Starts with a generic definition instead of applying the theory to the domain (1).
- Grade match: 3.3/5. The lowest rating (1) came with the lowest grade-match score.

**Lessons**
- Needs harder, subtler errors and domain-applied statements. Obvious mistakes remove the point.
- Let the student read first, then press to start recording. Drop or relax the hard 8 s limit.
- Accept paraphrases. Rule-matching to one expected answer breaks trust.
- Fits better as a warm-up or preparation mode than as an exam simulation.

---

### Dark Horse 2: No questions, free explanation (avg 4.2)
**What went well**
- **The clock and coloured bar were clear (4.8/5).**
- Makes you notice rambling and practise concise, uninterrupted answers. Gives thinking time.
- Grade plus reason quality: 3.5/5 on average, with a spread from 2 to 5.

**What did not go well**
- No precise feedback at the end. Suggestion: tell the student which points to cover in the time.
- No follow-ups or direction (2). Fixed timing is sometimes too long or too short (suggest choosing the time or setting it per topic).
- One user doubted that the AI would catch nonsense (rated 2).

**Expected vs. found**
- Preference between this and structured questions: structured 2, free 1, hybrid/both 2, "different purpose" 1. Silence alone is not enough: students still want probing, and the best value is **fluency and concision training**, not gap detection.
- Hybrid idea: give free time first, then probe in depth.

**Lessons**
- Keep the timer and the visual clock design.
- Position it as a delivery/fluency mode, or as the first phase before probing.
- Add a topic checklist at the end, and let time vary by topic.

---

## 3. Cross-cutting lessons

| # | Lesson | Level | Evidence |
|---|---|---|---|
| 1 | **An appropriate voice is important for the student's concentration.** A robotic voice distracts. A more natural, word-based voice keeps attention on the answer. Applies to every voice-based prototype. | Technical/UX | CEP 1 (1 respondent), relevant to all voice prototypes |
| 2 | **Feedback needs reasons, not only labels or grades.** Show where the answer was wrong, quote the student, give a model answer. | Content | CFP 2 (4/6), CEP 2 (4/6), DH2 (3), CEP 1 |
| 3 | **Keep grade and rationale together.** Nobody picked the bare grade. | Content | CEP 2 |
| 4 | **Trust in AI judgement is the main risk.** Sceptics doubt it can judge correctness or catch bluffing. Trust in generated questions is moderate (3.8/5). | Emotional | CEP 1, DH2, DH1, CFP 1 |
| 5 | **Ground everything in the source.** Show where questions come from. | Technical | CFP 1 (3/6) |
| 6 | **Adaptive follow-ups beat static lists**, with capped depth and clear links to the answer. | Process | CEP 1 (5/6 chose B) |
| 7 | **Pressure must be tuned.** Voice-only examiner is low-pressure. A hard 8 s limit is too much. A visible clock is liked. | Emotional | CEP 1, DH1, DH2 |
| 8 | **Read before recording.** Show the question text on screen and offer a transcript. | Technical/UX | CEP 1, DH1 |
| 9 | **Question quality: deeper, harder, less leading.** More why/how/connect/applied, fewer recall or "self-answering" questions. | Content | CFP 1, DH1, CEP 1/2 |
| 10 | **Speech is a barrier for some.** Recording discomfort and speech recognition errors. Offer a written option. | Technical | CEP 2, DH1 |
| 11 | **Interface preferences:** dark mode (2), more visual feedback (2), difficulty mode. | UX | CFP 1, CEP 2, CFP 2 |

---

## 4. Meta level: what we learned about the testing itself

**What worked**
- Testing six small prototypes in parallel gave a clear ranking and several repeatable themes.
- The Google Form had matched questions for each prototype type (e.g. "grade match", "clock clarity").

**What to improve**
- **Small samples:** 6 people per prototype, probably classmates from different courses (engineering and marketing topics appear). Treat results as signals.
- **Positive bias:** the average is 4.1/5. Ranking is more reliable than absolute scores. Several people said "nothing" for dislikes.
- **Self-report only:** "did the grade reflect your uncertainty?" is opinion. We have no measured agreement (e.g. human vs. LLM labels for CFP 2) or learning outcomes in this sheet.
- **Ambiguous labels:** "Both" was an answer for CEP 2. Prototype descriptions and what testers saw do not fully match for DH 1 and 2. Keep the ideas file in sync with what was shown.
- **Untested predictions:** first-time nerves, blank-student frustration, cross-chapter link quality, audible hesitation.

---

## 5. What we change next (less is more)

1. **Feedback v2:** grade + per-topic verdict (solid/shaky/not yet) + quote of the student's answer + model answer + one tip.
2. **Adaptive examiner as the default**, max two follow-ups, easier next question after a blank. Keep the static session as an entry level.
3. **Show the question on screen and a transcript.** Read first, then record. No hard 8 s limit.
4. **Source-linked questions** with the passage or slide shown, and more why/how/connect/applied questions.
5. **Make grading explainable:** reason, partial credit, paraphrase tolerance, finer scale.
6. **Reposition the Dark Horses:** DH2 as a timed fluency mode (keep the clock). DH1 only with harder, domain-specific errors, or as a warm-up.
