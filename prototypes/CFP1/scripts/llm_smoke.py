"""Smoke test: ask the configured model for tiny structured JSON."""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from pydantic import BaseModel  # noqa: E402

from app import llm  # noqa: E402


class Capital(BaseModel):
    country: str
    capital: str


if __name__ == "__main__":
    print(llm.chat_json("Answer with JSON.", "What is the capital of France?", Capital))
