"""scoring.py — evaluates whether a student detected the AI's deliberate errors.

Confidence signal (0-2):
  0 — student accepted the statement without any pushback
  1 — student challenged something but missed or only partially identified the error
  2 — student clearly and correctly identified at least one error
"""

from pydantic import BaseModel, Field
from ollama import AsyncClient

# Grade thresholds (applied to confidence_signal mapped 0-100)
GRADES = ((80, "A"), (60, "B"), (40, "C"), (20, "D"))

EVALUATION_SYSTEM_PROMPT = """\
You are grading a student's spoken response to an AI statement that contained \
deliberate factual errors.  The transcript comes from automatic speech recognition \
and may contain spelling or punctuation issues; ignore those.

Your task: decide whether the student identified any of the known errors.

Confidence signal:
  0 — the student accepted the statement without challenging anything
  1 — the student expressed doubt or caught part of the error but lacked precision
  2 — the student clearly and correctly identified at least one error

Return JSON with the fields: detected (bool), confidence_signal (0|1|2), \
explanation (one short sentence addressed to the student).
"""


class EvaluationResult(BaseModel):
    """Structured output from the error-detection evaluator."""

    detected: bool
    confidence_signal: int = Field(ge=0, le=2)
    explanation: str


def confidence_to_grade(confidence_signal: int) -> str:
    """Map a 0-2 confidence signal to an A-F letter grade."""
    score = confidence_signal * 50  # 0→0, 1→50, 2→100
    return next((grade for threshold, grade in GRADES if score >= threshold), "F")


class Evaluator:
    """Asks the LLM whether the student correctly pushed back on the AI's errors."""

    def __init__(self, host: str, model: str) -> None:
        self._client = AsyncClient(host=host)
        self._model = model

    async def evaluate(
        self,
        topic: str,
        statement: str,
        errors: list[str],
        transcript: str,
    ) -> EvaluationResult:
        """Return an *EvaluationResult* for the student's response to a flawed statement."""
        errors_text = "\n".join(f"- {e}" for e in errors)
        user_message = (
            f"Topic: {topic}\n\n"
            f"AI statement (contains deliberate errors):\n{statement}\n\n"
            f"Known errors in the statement:\n{errors_text}\n\n"
            f"Student's spoken response (transcript):\n{transcript or '(no response — student stayed silent)'}"
        )
        response = await self._client.chat(
            model=self._model,
            messages=[
                {"role": "system", "content": EVALUATION_SYSTEM_PROMPT},
                {"role": "user", "content": user_message},
            ],
            format=EvaluationResult.model_json_schema(),
            options={"temperature": 0},
        )
        return EvaluationResult.model_validate_json(response.message.content)
