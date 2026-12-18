"""Pydantic models: LLM response schemas (API models are added where needed)."""
from typing import Literal

from pydantic import BaseModel, Field

QuestionType = Literal["recall", "why", "how", "linking"]


class SegTopic(BaseModel):
    title: str
    start_ref: str
    end_ref: str
    is_content: bool = True  # False for title/agenda/reference-list slides


class SegResponse(BaseModel):
    topics: list[SegTopic]


class LLMQuestion(BaseModel):
    text: str = Field(min_length=5)
    type: QuestionType


class TopicContentResponse(BaseModel):
    questions: list[LLMQuestion] = Field(min_length=3, max_length=3)
    summary: str = Field(min_length=3)


class SelectResponse(BaseModel):
    topic_ids: list[str]  # most important first, e.g. ["T4", "T9"]


class LLMLink(BaseModel):
    source: str
    target: str
    reason: str


class LinksResponse(BaseModel):
    links: list[LLMLink]


# ---- API models ----
class RaterIn(BaseModel):
    name: str = Field(min_length=1, max_length=60)


class QuestionRatingIn(BaseModel):
    relevant: bool | None = None
    exam_like: bool | None = None
    answerable: bool | None = None
    rater_type: QuestionType | None = None


class LinkRatingIn(BaseModel):
    score: int = Field(ge=1, le=5)
