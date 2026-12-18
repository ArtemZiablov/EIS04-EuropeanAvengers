"""statement_gen.py — generates flawed statements for DarkHorse 1.

The LLM produces one statement per topic that contains one deliberate,
OBVIOUS factual error about a fundamental, widely known fact of the topic.

The LLM first writes the TRUE fact (correct_version) and then introduces one
error to produce the flawed statement.  The output is checked in code and
regenerated if the "error" is missing or the statement repeats one already
used for the topic.  Each statement is steered to a different ASPECT of the
topic so a small model does not keep returning its single favourite fact.
"""

import logging
import re
from collections.abc import Sequence
from difflib import SequenceMatcher

from ollama import AsyncClient
from pydantic import BaseModel, Field

log = logging.getLogger(__name__)

# How many times to ask the LLM before accepting an imperfect statement.
MAX_ATTEMPTS = 3
# An error description this similar to the statement just echoes it.
ECHO_RATIO = 0.95
# A new statement/fact this similar to an earlier one for the topic is a repeat.
REPEAT_RATIO = 0.8
# Temperature per attempt: retries get more varied.
TEMPERATURES = (0.7, 0.9, 1.1)

# Simple, generic angles that work for any topic and lead to basic facts.
# Each statement (and each retry) uses a different one, so consecutive
# statements are about different facts.
ASPECTS = (
    "what it is (its most basic definition)",
    "its main person, character or creator",
    "what it does or what it is used for",
    "where it comes from or where it happens",
    "what it is most famous for",
    "what it looks like (colour, shape or symbol)",
)


# ---------------------------------------------------------------------------
# LLM schema
# ---------------------------------------------------------------------------
# Field order matters: the model generates fields in this order, so it commits
# to the true fact first and then derives the flawed statement from it.

class FlawedStatement(BaseModel):
    """Structured output from the statement-generation prompt."""

    correct_version: str = Field(
        description="The corrected, fully accurate version of the statement: "
                    "a fundamental, widely known fact about the topic."
    )
    statement: str = Field(
        description="The flawed statement to be read aloud to the student. "
                    "It must contain one obvious, easy-to-spot error."
    )
    errors: list[str] = Field(
        description="Exactly one item describing the obvious factual error, in the "
                    "form 'Said <wrong detail>, but actually <correct detail>.' "
                    "For the grader only (never shown during the exam)."
    )


# ---------------------------------------------------------------------------
# System prompt
# ---------------------------------------------------------------------------

GENERATION_SYSTEM_PROMPT = """You are an examiner who deliberately puts OBVIOUS factual mistakes into statements so that the system can be tested easily.

Rules:
- Produce exactly ONE statement about the given topic.
- The statement must sound confident, as if spoken by an expert.
- Include exactly ONE factual error. The error must be OBVIOUS and EASY to spot:   anyone with basic, beginner-level knowledge of the topic should notice it   immediately.
- Good kinds of obvious errors: stating the exact opposite of a well-known fact,   wildly wrong numbers (e.g. off by orders of magnitude), attributing something   to a completely unrelated person or field, or saying that a core concept of the   topic does the opposite of what it really does.
- The error must be about a fundamental, widely known fact of the topic, never   about an obscure detail.
- Everything else in the statement must be correct, so the single error stands out.
- Keep it short and simple: 1-2 sentences, suitable for text-to-speech.

Work in this order:
1. correct_version: the fully accurate version of the fact.
2. statement: the same fact with the ONE error introduced. It MUST differ from    correct_version.
3. errors: one item saying exactly what is wrong, in the form    "Said <wrong detail>, but actually <correct detail>."
"""


# ---------------------------------------------------------------------------
# Validation helpers
# ---------------------------------------------------------------------------

def _norm(text: str) -> str:
    return " ".join(re.sub(r"[^a-z0-9]+", " ", text.lower()).split())


def _similar(a: str, b: str) -> float:
    return SequenceMatcher(None, _norm(a), _norm(b)).ratio()


def problems(stmt: FlawedStatement, previous: Sequence[str] = ()) -> list[str]:
    """Return a list of reasons why *stmt* is unusable (empty list = OK)."""
    issues = []
    if not stmt.statement.strip() or not stmt.correct_version.strip():
        issues.append("empty statement or correct_version")
    # Changing one detail keeps the texts very similar, so only exact equality
    # means "no mistake" (e.g. "1952" vs "1962" is a valid mistake).
    if _norm(stmt.statement) == _norm(stmt.correct_version):
        issues.append("statement is identical to the correct version (no mistake)")
    if not any(e.strip() for e in stmt.errors):
        issues.append("no error described")
    elif any(_similar(e, stmt.statement) >= ECHO_RATIO for e in stmt.errors):
        issues.append("error description just repeats the statement")
    # *previous* holds earlier statements AND their correct versions, so the
    # same fact with a different mistake also counts as a repeat.
    mine = (stmt.statement, stmt.correct_version)
    if any(_similar(m, p) >= REPEAT_RATIO for m in mine for p in previous):
        issues.append("repeats an earlier statement for this topic")
    return issues


# ---------------------------------------------------------------------------
# Generator class
# ---------------------------------------------------------------------------

class StatementGenerator:
    """Uses an Ollama LLM to produce a flawed statement for a given topic."""

    def __init__(self, host: str, model: str) -> None:
        self._client = AsyncClient(host=host)
        self._model = model

    async def generate(self, topic: str, previous: Sequence[str] = ()) -> FlawedStatement:
        """Return a *FlawedStatement* for *topic* that differs from *previous* ones.

        *previous* holds the statements and correct versions already used for
        this topic (two entries per earlier statement).
        """
        avoid = ""
        if previous:
            listed = "\n".join(f"- {p}" for p in previous)
            avoid = f"\n\nThese facts were already used; choose a DIFFERENT fact:\n{listed}"

        stmt: FlawedStatement | None = None
        for attempt in range(1, MAX_ATTEMPTS + 1):
            # Each statement gets its own block of MAX_ATTEMPTS aspects, so
            # consecutive statements never share an aspect (even on retries).
            index = (len(previous) // 2) * MAX_ATTEMPTS + attempt - 1
            aspect = ASPECTS[index % len(ASPECTS)]
            user_message = f"Topic: {topic}\nFocus on: {aspect}.{avoid}"
            temperature = TEMPERATURES[min(attempt, len(TEMPERATURES)) - 1]
            response = await self._client.chat(
                model=self._model,
                messages=[
                    {"role": "system", "content": GENERATION_SYSTEM_PROMPT},
                    {"role": "user", "content": user_message},
                ],
                format=FlawedStatement.model_json_schema(),
                options={"temperature": temperature},
            )
            stmt = FlawedStatement.model_validate_json(response.message.content)
            issues = problems(stmt, previous)
            if not issues:
                return stmt
            log.warning(
                "Statement attempt %d/%d for %r (focus: %s) rejected: %s | %r",
                attempt, MAX_ATTEMPTS, topic, aspect, "; ".join(issues), stmt.statement,
            )

        log.warning("Using last statement for %r despite problems.", topic)
        assert stmt is not None
        return stmt
