# NABC: need, approach, benefit, competition
## Idea

An AI examiner bot which takes the student's material, generates a list of questions, asks them aloud one at a time, listens to each answer and gives feedback.

## The NABC cross

| | |
|---|---|
| **N - Need:** Students revise for oral exams by reading, and then discover in the room that they cannot answer properly under stress. | **A - Approach:** Upload the course pack. A voice asks questions from it, follows up on weak answers, and ends with a per-topic verdict backed by the student's own words. |
| **B - Benefit:** The student rehearses the moment of answering, not just the content, and gets an honest readiness signal before the exam rather than after it. | **C - Competition:** Study partners, static tools (Quizlet, NotebookLM), and general chat assistants with a voice mode. None of them both ask out loud *from your material* and judge how you came across. |

---

## N - Need

**The problem.** Preparation for an oral exam is done in silence: re-reading slides, re-writing notes, telling yourself you know it. The exam is spoken, adaptive and interrupted. The gap between the two only shows up in the room, when it is too late to fix. The one thing that would close it, somebody who knows the material and will question you properly, is the thing students cannot get on demand.

**The typical customer.** Students sitting oral exams. Two groups, split by experience of the format, not by when they revise:

- **The first-timer.** Little or no experience of oral exams, often from an education system where exams are written. Wants to *experience* the format in advance and to *reduce* the fear of freezing.
- **The experienced student.** Has sat several. Wants to *expose* weak topics and to *calibrate* their own sense of readiness, which they know is unreliable.

**The everyday situation.** The last week before the exam, alone in a study room or at home, with the slides open. A study partner might run a mock session once, is too kind to interrupt, and is busy with their own exam. The night before, the student still cannot say which topics are safe.

**The need that results.** To rehearse answering out loud under something like real examiner pressure, on their own material, as often as they want, and to be told honestly
where they stand.

> From the assumption matrix, the danger-zone assumption behind this need: *the oral format is itself a source of difficulty, separate from knowing the content, and what holds students back is the absence of someone to question them.*

## A - Approach

**The approach to a solution.** Turn the student's own course pack into a spoken exam that adapts, and end it with a verdict they can act on.

1. **The material becomes the exam.** Slides, notes and books are uploaded and turned into topics with questions per topic - the student is only ever asked about what their course actually covers. *(CFP 1 tested this step.)*
2. **The exam is spoken.** A voice asks; the student answers aloud; nothing is typed.
3. **It adapts.** A weak answer is followed up, capped at two follow-ups, then the exam moves on. A strong answer moves to a related topic. After a blank, the next question is easier instead of a third probe. *(CEP 1 tested the cap and the pressure.)*
4. **The verdict is per topic, with evidence.** Each topic comes back *solid*, *shaky* or *not yet*, quoting what the student said as the reason, plus one tip. *(CEP 2 tests this against a plain A–F grade.)*

**Product, service or process.** A web app that runs in the browser: upload, session, feedback. Microphone and speakers only, no install, usable on a laptop in a study room. Sessions are short enough to fit between lectures.

**How it would earn money.** Free for a limited number of sessions per course, so a student can try it in the week that matters. Paid per semester for unlimited sessions and multiple courses. The second route is the university: a department licence for a programme, which is also what makes "practise in the real exam room" and shared, anonymised question banks possible. Students are the users in both cases; only the payer changes.

**What is deliberately not in it.** No leaderboard, no comparison with classmates, no recording kept longer than the session needs. Students told us the fear is being seen failing; a product that records that fear is a product they will not open.

## B - Benefit

**For the student - qualitative.**

- They have already *answered out loud* before the exam, so the forma is not new.
- They find the gap between "I read it" and "I can say it" in a study room, not in the exam room.
- They know which topics to spend the last evening on, and which to leave alone.
- Stumbling is survivable: the follow-up cap and the easier next question rehearse recovery, which is what students named as the fear.

**For the student - quantitative.** Targets to hold ourselves to, not results we have:

| Claim | How it is measured |
|---|---|
| A full session fits in **10–15 minutes**, four main questions | Session length in the prototype logs |
| A student can run **a session a day** in the final week without new material | Repeat sessions per participant |
| Setup from upload to first question: **under 5 minutes** | Timed in the test |
| The per-topic verdict is acted on: the student revises a topic marked *not yet* | Asked in the feedback form |

**For us.** Every session is evidence about the same question, what the student could and could not say, which is the asset nobody else is collecting and what makes the readiness signal better over time. Course packs come from students, so a new course costs nothing. University licences give a reason for departments to hand the tool to a whole cohort rather than one student at a time.

## C - Competition

**Alternatives today.**

| Alternative | What it gives | Where it stops |
|---|---|---|
| A study partner or friend | A real voice, real follow-ups | Rarely available, too kind to interrupt, busy with their own exam |
| Quizlet, flashcards | Recall drill on the content | Written, not spoken; no follow-ups; no judgement of delivery |
| NotebookLM and similar document tools | Works from *your* material, can summarise and quiz | The student reads; it does not run an exam or judge how an answer came across |
| General chat assistants with voice mode | Will hold a spoken conversation | Not tied to the course pack, does not keep examiner pressure, agreeable rather than demanding |
| Speaking-coach tools (e.g. Yoodli) | Feedback on delivery, filler words, pace | Knows nothing about the subject; cannot tell a fluent wrong answer from a right one |
| Past exam question lists | What was actually asked | Static; nobody asks them out loud or reacts to the answer |

**Alternatives in the future.** Universities putting AI tutors into the LMS; the large assistants adding study and voice modes that get closer to this; other teams building the same thing for oral exams. The defensible part is not the voice, it is the loop between the student's own material, the adaptive questioning and the evidence-backed per-topic verdict, and the session data that loop produces.

**Unique selling points.**

1. **Your material, asked out loud.** Not a generic question bank and not a reading tool.
2. **Examiner pressure you control.** Follow-ups that escalate, capped so one bad answer cannot sink the session.
3. **A verdict per topic, with your own words as the evidence.** Not a bare grade, the thing students dispute when it arrives without proof.
4. **Safe to stumble.** Private by default, nothing kept, no comparison with classmates.

---

## Variation: the NABC pitch

**Hook.** "You can read a chapter five times and still not be able to say it out loud. The exam is the first time you find out."

**Core.** The NABC above, in order: the silent preparation and the missing examiner → the course pack becomes a spoken, adaptive exam → you rehearse the moment of answering and learn which topics are safe → everything else is either a tool that reads to you or a friend who is too kind to interrupt.

**Close.** Six prototypes have been built and twelve students across five fields have been through them. We now know the voice creates real pressure and that students act on evidence-backed feedback and dispute a bare grade. Next: one session, end to end, on a real course pack, with the students who tested it.
