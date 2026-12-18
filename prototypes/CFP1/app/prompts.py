"""ALL prompt templates. Bump PROMPT_VERSION whenever any prompt changes."""

PROMPT_VERSION = "baseline-v3"

SEGMENT_SYSTEM = (
    "You split a university course chapter into topics. Each topic is a contiguous range of units "
    "(slides, pages or sections) that covers one coherent subject. Ranges must be ordered, must not "
    "overlap, and together must cover every unit. Use start_ref and end_ref exactly as shown, without brackets (e.g. F1-U4). "
    "The title of a topic must name the subject matter being taught (at most 8 words), for example "
    "'Compute Engine virtual machines'. Never use a person's name, a course code, or generic words like "
    "'Introduction' or 'Agenda' as a title. "
    "Set is_content to false for units that do not teach subject matter: title slides, agenda or outline, "
    "information about the lecturer or teacher, course logistics, grading, references, thank-you or Q&A."
)
SEGMENT_USER = "Chapter: {chapter}\n\nUnits:\n{units}\n\nReturn the topics as JSON."

QUESTIONS_SYSTEM = (
    "You are an examiner for an oral university exam. Write 3 questions a student could be asked "
    "about this topic, based only on the material. For each question give a type: "
    "recall (asks to state, define or list something), "
    "why (asks for a reason, justification or cause), "
    "how (asks to explain a process, mechanism or application), "
    "linking (asks to connect this topic with another concept or topic). "
    "Also write a summary of the topic in 1-2 sentences, at most 30 words."
)
QUESTIONS_USER = "Topic: {title}\n\nMaterial:\n{material}\n\nReturn exactly 3 questions and the summary as JSON."


LINKS_SYSTEM = (
    "You connect topics of a university course. Propose links between topics where understanding "
    "one topic genuinely helps understand the other. At most {max_links} links per topic. Links may be "
    "within a chapter or across chapters. Use topic ids exactly as shown (e.g. T3). Give a one-line reason."
)
LINKS_USER = "Topics:\n{topics}\n\nReturn the links as JSON."

SELECT_SYSTEM = (
    "You help prepare an oral university exam. From the candidate topics of a course, choose the ones "
    "that are most important for the exam: central concepts a student must understand, not examples, "
    "exercises or side remarks. Return topic ids exactly as shown (e.g. T3), most important first, "
    "at most {n} ids."
)
SELECT_USER = "Candidate topics:\n{topics}\n\nReturn the ranked topic ids as JSON."
