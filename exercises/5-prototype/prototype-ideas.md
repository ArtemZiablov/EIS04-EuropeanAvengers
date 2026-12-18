# Prototypes: CFP, CEP and Dark Horse

## CFP 1: From my material
- **Setup:** An LLM receives a real course pack and produces a topic map with 3 questions per topic. A student rate every question as relevant, exam-like and answerable, and judge whether the links between topics make sense.
- **Expected result:** Generated questions cover the main topics, but rarely goes deeper into knowledge that can be extrapolated from the material but is not clearly stated. Links make sense within a chapter but feel random across chapters.

## CFP 2: Clear or not?
- **Setup:** Record 4 spoken answers for each student, using the CEP 2 questions for their field. Two teammates label each one solid, shaky or weak. An LLM then labels the same answers from the transcript alone, and the two sets of labels are compared.
- **Expected result:** Humans agree on the extremes and disagree on the middle. The LLM misses hesitation that can only be heard, such as pauses and tone, and rates an answer as solid even if it was shaky.

## CEP 1: The TTS examiner
- **Setup:** A basic text-to-speech voice asks the questions, and a hidden teammate types or picks each next line (Wizard of Oz). Each student does two sessions. In session A the questions come from a fixed list. In session B the examiner adapts: after a weak answer it asks up to two follow-ups, and after a strong one it moves to a related topic.
- **Expected result:** The synthetic voice creates real pressure, though less than a human examiner would. First-timers feel it most at the start, then settle. Session B feels more like a real exam and exposes more gaps. Probing a student who has gone blank frustrates them, so follow-ups need a cap and the next question should be easier.

## CEP 2: What the feedback says
- **Setup:** After a session, each student gets one of two cards. Card A has an A to F grade. Card B rates each topic as solid, shaky or not yet, quotes the student's own answer as evidence and gives one tip.
- **Expected result:** Students prefer card B and act on it. They dispute judgements that come without evidence. This tests whether the A to F grade really is incidental, as the assumption matrix says.

## Dark Horse 1: What if you have to argue against AI? 
- **Setup:** Students define a few topics and AI starts talking about them, but making mistakes. The student has to identify the mistakes, stop the AI and explain why it's wrong.
- **Expected result:** students with solid knowledge push back, while shaky ones accept wrong claims. That gives a confidence signal that doesn't depend on how fluent the answer sounds

## Dark Horse 2: What if there are no questions at all?
- **Setup:** The student receives only a topic name and talks about it for one minute without interruption. The AI scores it based on the explanation and randomly picks which topic comes next.
- **Expected result:** Gaps surface through unclear explanations and repetition rather than through follow-ups. This tests whether probing is really necessary or whether topic switching alone is enough.
