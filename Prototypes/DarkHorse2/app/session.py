import asyncio
import json
import logging
import random
import re
from collections.abc import Awaitable, Callable, Sequence
from dataclasses import asdict, dataclass
from datetime import datetime
from difflib import SequenceMatcher
from pathlib import Path

import numpy as np

from .scoring import TARGET_SECONDS, TIME_BANDS, Assessor, time_penalty, to_grade
from .stt import SAMPLE_RATE, Transcriber, Word

SILENCE_TIMEOUT = 6
TAIL_SECONDS = 6
MIN_ANSWER_SECONDS = 0.5
STOP_PHRASE = "proceed with the next topic"
PHRASE_THRESHOLD = 0.8

QUESTIONS = (
    "Could you please explain {}?",
    "Can you tell me about {}?",
    "What can you tell me about {}?",
)
def intro(count: int) -> str:
    return (
        f"Welcome. I will ask you about {count} of your topics. "
        f"For each one, aim to talk for about {TARGET_SECONDS} seconds, as time is also a factor in your score. "
        f"When you are done, stay silent for {SILENCE_TIMEOUT} seconds or say: {STOP_PHRASE}. "
    )

log = logging.getLogger(__name__)
Send = Callable[[dict], Awaitable[None]]


class ProtocolError(Exception):
    pass


@dataclass
class TopicResult:
    topic: str
    seconds: float
    transcript: str
    accuracy: int | None = None
    penalty: int | None = None
    score: int | None = None
    grade: str = "N/A"
    reason: str = "Assessment failed."


def find_phrase(words: Sequence[Word], phrase: str = STOP_PHRASE) -> float | None:
    tokens = [(token, word.start) for word in words for token in _normalise(word.text)]
    target = phrase.split()
    best_ratio, best_start = 0.0, None
    for i in range(len(tokens)):
        for size in (len(target) - 1, len(target), len(target) + 1):
            window = tokens[i : i + size]
            if len(window) < size:
                break
            ratio = SequenceMatcher(None, " ".join(t for t, _ in window), phrase).ratio()
            if ratio > best_ratio:
                best_ratio, best_start = ratio, window[0][1]
    return best_start if best_ratio >= PHRASE_THRESHOLD else None


def _normalise(text: str) -> list[str]:
    return re.sub(r"[^a-z]+", " ", text.lower()).split()


class Session:
    def __init__(self, transcriber: Transcriber, assessor: Assessor, send: Send, data_dir: Path) -> None:
        self._transcriber = transcriber
        self._assessor = assessor
        self._send = send
        self._data_dir = data_dir
        self._topics: list[str] = []
        self._index = -1
        self._audio = bytearray()
        self._answering = False
        self._assessments: list[asyncio.Task[TopicResult]] = []

    async def open(self) -> None:
        await self._send(
            {
                "type": "config",
                "target_seconds": TARGET_SECONDS,
                "time_bands": [limit for limit, _ in TIME_BANDS],
                "silence_timeout": SILENCE_TIMEOUT,
            }
        )

    def add_audio(self, chunk: bytes) -> None:
        if self._answering:
            self._audio.extend(chunk)

    async def handle(self, message: dict) -> None:
        match message.get("type"):
            case "start":
                await self._start(message.get("topics"), message.get("count"))
            case "pause" if self._answering:
                await self._check_stop_phrase()
            case "silence_timeout" if self._answering:
                await self._end_answer(self._sample_count() - SILENCE_TIMEOUT * SAMPLE_RATE)
            case "pause" | "silence_timeout":
                pass
            case other:
                raise ProtocolError(f"Unknown message type: {other}")

    async def _start(self, topics: object, count: object) -> None:
        if self._topics:
            raise ProtocolError("Session already started.")
        if not isinstance(count, int) or isinstance(count, bool) or count < 1:
            raise ProtocolError("The number of questions must be a positive integer.")
        if not isinstance(topics, list) or not all(isinstance(t, str) for t in topics):
            raise ProtocolError("Topics must be a list of strings.")
        cleaned = list(dict.fromkeys(t.strip() for t in topics if t.strip()))
        if len(cleaned) < count:
            raise ProtocolError(f"Enter at least {count} distinct topics.")
        self._topics = random.sample(cleaned, count)
        await self._ask_next()

    async def _ask_next(self) -> None:
        self._index += 1
        if self._index == len(self._topics):
            await self._finish()
            return
        topic = self._topics[self._index]
        prompt = random.choice(QUESTIONS).format(topic)
        self._audio.clear()
        self._answering = True
        await self._send(
            {
                "type": "question",
                "index": self._index,
                "total": len(self._topics),
                "topic": topic,
                "prompt": intro(len(self._topics)) + prompt if self._index == 0 else prompt,
            }
        )

    async def _check_stop_phrase(self) -> None:
        audio = self._samples()
        tail_start = max(0, len(audio) - TAIL_SECONDS * SAMPLE_RATE)
        words = await asyncio.to_thread(self._transcriber.words, audio[tail_start:])
        start = find_phrase(words)
        if start is not None:
            await self._end_answer(tail_start + int(start * SAMPLE_RATE))

    async def _end_answer(self, cut: int) -> None:
        self._answering = False
        await self._send({"type": "topic_end"})
        audio = self._samples()[: max(0, cut)]
        seconds = len(audio) / SAMPLE_RATE
        transcript = ""
        if seconds >= MIN_ANSWER_SECONDS:
            transcript = await asyncio.to_thread(
                self._transcriber.transcribe, audio, f"A spoken explanation of {self._topics[self._index]}."
            )
        result = TopicResult(self._topics[self._index], round(seconds, 1), transcript)
        self._assessments.append(asyncio.create_task(self._assess(result)))
        await self._ask_next()

    async def _assess(self, result: TopicResult) -> TopicResult:
        if not result.transcript:
            accuracy, result.reason = 0, "No answer was given."
        else:
            try:
                assessment = await self._assessor.assess(result.topic, result.transcript)
            except Exception:
                log.exception("Assessment failed for topic %r", result.topic)
                return result
            accuracy, result.reason = assessment.accuracy, assessment.reason
        result.accuracy = accuracy
        result.penalty = time_penalty(result.seconds)
        result.score = max(0, accuracy - result.penalty)
        result.grade = to_grade(result.score)
        return result

    async def _finish(self) -> None:
        await self._send({"type": "scoring"})
        results = await asyncio.gather(*self._assessments)
        self._save(results)
        await self._send(
            {
                "type": "results",
                "results": [{"topic": r.topic, "grade": r.grade, "reason": r.reason} for r in results],
            }
        )

    def _save(self, results: list[TopicResult]) -> None:
        directory = self._data_dir / "sessions"
        directory.mkdir(parents=True, exist_ok=True)
        path = directory / f"{datetime.now():%Y%m%d-%H%M%S}.json"
        path.write_text(json.dumps([asdict(r) for r in results], indent=2), encoding="utf-8")

    def _sample_count(self) -> int:
        return len(self._audio) // 2

    def _samples(self) -> np.ndarray:
        return np.frombuffer(self._audio, dtype=np.int16).astype(np.float32) / 32768
