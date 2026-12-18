from ollama import AsyncClient
from pydantic import BaseModel, Field

TARGET_SECONDS = 60
TIME_BANDS = ((20, 0), (40, 5))
MAX_TIME_PENALTY = 10
GRADES = ((90, "A"), (80, "B"), (70, "C"), (60, "D"))

SYSTEM_PROMPT = f"""You are a strict but fair university examiner assessing a spoken answer in a master's level oral exam.
The student was asked to explain a topic and had only about {TARGET_SECONDS} seconds, so a concise overview is expected.
The answer is an automatic speech recognition transcript, not written text. It may contain misheard or
misspelled words, especially technical terms, tool names and acronyms, as well as filler words and
broken sentences. If a word sounds like the correct term, treat it as that term. Never lower the
accuracy because of spelling, grammar or recognition errors, or because the answer is short.
First, list factual errors in the answer, or write "none". Then list the core ideas of the topic that
an expert would expect even in a short overview and that the answer does not cover, or write "none".
Then give the accuracy using these bands:
90-100: no errors and all core ideas covered.
75-89: most core ideas covered, minor gaps or one small inaccuracy.
60-74: some core ideas covered, clear gaps or inaccuracies.
40-59: superficial (names the topic without explaining how or why it works) or partly wrong.
0-39: mostly wrong, irrelevant, or almost empty.
Finally, give the reason as one short sentence addressed to the student. Do not mention spelling,
transcription errors or the length of the answer."""

class Assessment(BaseModel):
    errors: str
    missing_core_ideas: str
    accuracy: int = Field(ge=0, le=100)
    reason: str


def time_penalty(seconds: float) -> int:
    distance = abs(seconds - TARGET_SECONDS)
    return next((penalty for limit, penalty in TIME_BANDS if distance <= limit), MAX_TIME_PENALTY)


def to_grade(score: int) -> str:
    return next((grade for threshold, grade in GRADES if score >= threshold), "F")


class Assessor:
    def __init__(self, host: str, model: str) -> None:
        self._client = AsyncClient(host=host)
        self._model = model

    async def assess(self, topic: str, transcript: str) -> Assessment:
        response = await self._client.chat(
            model=self._model,
            messages=[
                {"role": "system", "content": SYSTEM_PROMPT},
                {"role": "user", "content": f"Topic: {topic}\n\nTranscript of the answer:\n{transcript}"},
            ],
            format=Assessment.model_json_schema(),
            options={"temperature": 0},
        )
        return Assessment.model_validate_json(response.message.content)
