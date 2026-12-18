# Testing Sheet: AI examiner for oral exams

This document corresponds to the Testing Sheet exercise.

## Overview

| Prototype | Tests | Avg. rating (1-5) | Hypothesis | Verdict |
|---|---|---|---|---|
| CFP 1 From my material | 6 | 4.5 | Questions from the course pack are relevant and exam-like | Mostly verified |
| CFP 2 Clear or not? | 6 | 4.2 | The AI can tell clear from shaky answers | Partly verified: the AI was a little stricter than the humans, probably because the rubric was quite tight |
| CEP 1 The TTS examiner | 6 | 4.2 | A voice creates pressure, and adaptive follow-ups beat a fixed list | Verified for adaptivity, weak on pressure |
| CEP 2 What the feedback says | 6 | 4.3 | Evidence-backed feedback beats a bare A-F grade | Verified, people preferred both |
| Dark Horse 1 Spot the mistake | 6 | 3.2 | Reversing the roles exposes gaps | Not verified: the idea did not work out as expected, it was difficult to find the balance between easy and difficult mistakes |
| Dark Horse 2 No questions at all | 6 | 4.2 | Free talking surfaces gaps without probing | Partly verified: testers really appreciated the time limit, because it let them practise tailoring their answer to the time available. However, every exam the testers had taken was a sequence of questions, not an open topic, while some exams at SDU are open-topic, so we cannot confirm how well this holds for those |

Overall average rating: 4.1 / 5 (n = 36).

---

## CFP 1: From my material

### 1. Test scenario

| Brief description | Test criteria |
|---|---|
| An LLM reads a real course pack (Viola-Jones, computer vision) and produces a topic map with 3 questions per topic. Students rate each question and judge the links between topics. | Verified if: average trust in the questions is 4 or higher (1-5); students rate the tool as equal or better than writing their own questions (3 or higher); at most 1 in 6 flags the source or questions as irrelevant. |

| Procedure | Roles | Questions |
|---|---|---|
| 1. Student opens the topic map and reads the generated questions. 2. Rates them for relevance, exam-likeness and answerability. 3. Judges whether the topic links make sense. 4. Fills in the form. | Facilitator (Artem): explains the task, does not defend the tool. Note-taker (Miguel): writes exact quotes. Observer (Jonathan): watches where they hesitate or open the sources. | Trust 1-5 for exam preparation. Compared with writing your own questions, 1-5. Which question types help most? One missing or clearly bad question, and why? |

### 2. Test results

| Documentation | Learnings |
|---|---|
| Trust: 3.8 average. Compared with writing own questions: 4.3 average. Most helpful types: how/apply 5 of 6, why 4, connecting topics 4, definitions 3. "its too simple and almost answers itself" (a Viola-Jones weak-learners question). "the source material wasnt relevant." "I would add a window that shows the part of the PDF where the question was taken from." "The link between topics is a frequently used question." | The material-to-exam step works: it beats self-written questions. Students want depth (how, why, links), not recall, which matches our expected lean towards definitions. Trust is lower than usefulness, so show the source slide next to each question. |

---

## CFP 2: Clear or not?

### 1. Test scenario

| Brief description | Test criteria |
|---|---|
| About 15 spoken answers are labelled clear, shaky or weak by teammates and by an LLM from the transcript alone. In the form, students also saw the label given to their own answers. | Verified if: at least 4 of 6 say the label was "about right"; students who were unsure see that reflected in the label ("Yes" or "Partly"); nobody reports a clearly wrong label without explanation. |

| Procedure | Roles | Questions |
|---|---|---|
| 1. Student records spoken answers. 2. Receives the label from the human and the AI grader. 3. Compares it with how they thought they did. | Facilitator (Jonathan), note-taker (Artem), observer (Miguel). | Label versus how you actually answered. For the question you felt least sure of, did the label reflect it, and why? |

### 2. Test results

| Documentation | Learnings |
|---|---|
| Label vs own answer: about right 4, slightly too generous 1, slightly too harsh 1. Unsure reflected: yes 3, partly 3. "I have a habit of stuttering when I am unsure." "because I was inventing the answer and it caught me being shaky." "the categories are quite broad... a range of responses could be classified as shaky." "That the answers were given without any reasoning behind them." | The labels are credible: 4 of 6 about right, and an invented answer was caught. Four of six asked for the reason behind the label, so a bare label is not enough. "Shaky" is too broad a bucket. Harsh labels came from partial answers judged as incomplete, so the grader must credit a correct part. Note: this form gives student perception only. The human vs LLM comparison on hesitation and fluent-but-wrong answers still needs its own analysis. |

---

## CEP 1: The TTS examiner

### 1. Test scenario

| Brief description | Test criteria |
|---|---|
| A basic text-to-speech voice asks questions, with a hidden teammate choosing each next line (Wizard of Oz). Session A uses a fixed list. Session B adapts: up to two follow-ups after a weak answer, a related topic after a strong one. | Verified if: at least 4 of 6 prefer session B; the adaptive follow-ups are described as useful, not as annoying; the voice creates some sense of exam pressure. |

| Procedure | Roles | Questions |
|---|---|---|
| 1. Student runs session A, then session B. 2. Fills in the form. | Facilitator (Aljaz), note-taker (Jeremy), and the hidden "wizard" who picks the next line (Leo).| Which session would you rather practise with and why? How did the smaller follow-ups feel? What would the other session need? |

### 2. Test results

| Documentation | Learnings |
|---|---|
| Preferred session B: 5 of 6 (A: 1). Follow-ups felt: "showed me what I don't know" 2, "pushed or tested harder" 2, really good 1, didn't notice 1. "I did not feel pressured at all." "the examiner really did not react so maybe it should give feedback." "I am sceptical that AI can really judge a human performance." "I would have the question being written on the side." | Adaptivity is the clearest win: 5 of 6 prefer B and follow-ups are read as useful. Pressure is the weak spot: one felt none, one said it is less intimidating than a person. The follow-up cap was not tested against a frozen student, since nobody reported frustration. Ask for improvements: show the question on screen, a more natural voice, some immediate reaction from the examiner, and one sceptic doubts AI as judge. |

---

## CEP 2: What the feedback says

### 1. Test scenario

| Brief description | Test criteria |
|---|---|
| After a session, students see Card A (A-F grade) and Card B (per topic: solid, shaky or not yet, quoting the student's words, plus one tip). | Verified if: most students prefer Card B or ask for the evidence; nobody finds the A-F grade enough alone. This tests the assumption "A-F is incidental". |

| Procedure | Roles | Questions |
|---|---|---|
| 1. Student conducts an exam session with the AI examiner. 2. Student sees both cards. 3. Chooses the more useful. 4. Explains why. | Facilitator (Miguel), note-taker (Jonathan) and observer (Artem).| Which version do you prefer, A, B or both? Why? |

### 2. Test results

| Documentation | Learnings |
|---|---|
| Both: 5 of 6, Card B: 1, Card A alone: 0. "I like to know what I did wrong more than the overall result." "It gives you the idea of the grade to expect and feedback on your answers so you could understand what to study more." "Doesn't give the best possible answer at the evaluation step." | Nobody wants the grade alone, so evidence is needed. But 5 of 6 still want the grade next to it, so it is not purely incidental. Keep both: a per-topic verdict with the student's words, plus a simple overall grade. Requested extras: the model answer, a more visual presentation, a written transcript. |

---

## Dark Horse 1: Spot the mistake

### 1. Test scenario

| Brief description | Test criteria |
|---|---|
| The AI makes short statements on a topic, some wrong. The student has 8 seconds to answer and says whether and why it is wrong. | Verified if: average rating is 4 or higher; statements are rated "about right" in difficulty; the grading of spoken corrections is judged fair. |

| Procedure | Roles | Questions |
|---|---|---|
| 1. Student hears a statement. 2. Answers within the time limit. 3. Receives feedback. | Facilitator (Jeremy), note-taker (Leo), observer (Aljaz). | How well did the grade match your knowledge, 1-5? Were the AI's mistakes too obvious, too hard to spot, or about right? |

### 2. Test results

| Documentation | Learnings |
|---|---|
| Rating 3.2 (lowest). Grade match 3.3 average. Mistakes: too obvious or easy 5 of 6, hard 1. "The statements are too easy." "The 8 seconds time limit gives me anxiety." "The prototype did not hear correctly the corrections." "If you already know that a statement on a topic is wrong, it gives you unnecessary help." | The idea has value (it "forces you to be more proactive"), but the execution failed: easy errors, a rigid expected answer that marks correct paraphrases as wrong, and speech recognition that missed corrections. The 8-second limit caused anxiety, which also shows that a timer can create pressure. Park it as a warm-up mode, not the MVP. |

---

## Dark Horse 2: No questions at all

### 1. Test scenario

| Brief description | Test criteria |
|---|---|
| The student gets only a topic name and talks for a timed period without interruption. A clock and a coloured bar show the penalty-free zone. | Verified if: the clock is clear to the student (4 or higher); the grade and reason are balanced (3 or higher); students see value without follow-ups. |

| Procedure | Roles | Questions |
|---|---|---|
| 1. Student gets a topic. 2. Talks freely. 3. Receives a grade and reason. | Facilitator (Leo), note-taker (Aljaz), observer (Jeremy).| Was the clock and bar clear? How do the grade and reason compare with your answer? Free talking or structured questions? |

### 2. Test results

| Documentation | Learnings |
|---|---|
| Rating 4.2. Clock clarity 4.8 average. Grade and reason balance 3.5 average (range 2-5). Preference: structured 2, free 1, both or complementary 3. "it made me realise I'm rambling too much." "It gives you a visual indication of how fast a minute passes." "I wouldn't use ai to judge an oral exam." | The clock works and the format teaches concision. Free talking does not replace structured questions: students see it as complementary, and one suggests free talking first, then depth. Feedback was too thin (asked for more detail and the key points to cover). Keep it as an opening step before probing. |

---

## Cross-cutting learnings

1. **The adaptive spoken examiner is the right core.** Session B won 5 of 6, and CFP 1 beat self-written questions. This supports the danger-zone assumption: the oral format, not the content, is the gap.
2. **Feedback needs evidence.** CFP 2 (4 of 6 asked for reasons), DH 2 and CEP 2 all say the same. Nobody chose the grade alone, though most still want it. Hypothesis "A-F is incidental" is only partly true.
3. **Trust in the AI judge is the biggest risk.** Sceptics appear in CEP 1, DH 2 and DH 1, and mistakes came from rigid expected answers, partial answers and missed speech. This is the "AI grading without hallucinations" assumption from the 5WH.
4. **Pressure is weaker than hoped.** Only timers (the 8-second limit, the clock) clearly created it. Test the follow-up cap with a frozen student.
