"""session.py — manages the full DarkHorse 1 session lifecycle.

State machine:
  IDLE → (start message) → INTRO → STATEMENT → LISTENING → NEXT_STATEMENT
                                                          → NEXT_TOPIC
                                                          → RESULTS

For each topic the AI reads *statements_per_topic* flawed statements.
After each statement the student responds; the response window closes once the
student has been silent for SILENCE_TIMEOUT seconds, and the answer is evaluated.
"""

import asyncio
import json
import logging
import random
from collections.abc import Awaitable, Callable
from dataclasses import asdict, dataclass, field
from datetime import datetime
from pathlib import Path

import numpy as np

from .scoring import EvaluationResult, Evaluator, confidence_to_grade
from .statement_gen import FlawedStatement, StatementGenerator
from .stt import SAMPLE_RATE, Transcriber

# ---------------------------------------------------------------------------
# Constants
# ---------------------------------------------------------------------------

# Seconds of continuous silence before the listening window closes automatically.
SILENCE_TIMEOUT = 8
# Minimum answer duration to attempt transcription (avoids empty transcripts).
MIN_ANSWER_SECONDS = 0.5

# Intro template (filled in session._intro_text).
INTRO_TEMPLATE = (
    "Welcome. I will make {count} statement{s} and you must argue against any mistakes I make. "
    "Listen carefully — I may say something that sounds right but is actually wrong. "
    "When you want to push back, just start speaking. "
    f"When you stay silent for {SILENCE_TIMEOUT} seconds, your answer is finished."
)

log = logging.getLogger(__name__)
Send = Callable[[dict], Awaitable[None]]


# ---------------------------------------------------------------------------
# Data classes
# ---------------------------------------------------------------------------

@dataclass
class StatementResult:
    """Result for one AI statement within a topic."""

    topic: str
    statement: str
    errors: list[str]
    correct_version: str = ""
    transcript: str = ""
    detected: bool = False
    confidence_signal: int = 0
    grade: str = "F"
    explanation: str = "No response."


@dataclass
class TopicSummary:
    """Aggregated result for one topic (all its statements)."""

    topic: str
    statements: list[StatementResult] = field(default_factory=list)

    @property
    def detected_count(self) -> int:
        return sum(1 for s in self.statements if s.detected)

    @property
    def total_count(self) -> int:
        return len(self.statements)

    @property
    def overall_grade(self) -> str:
        if not self.statements:
            return "F"
        avg_confidence = sum(s.confidence_signal for s in self.statements) / len(self.statements)
        # Map average 0-2 signal to grade bands
        if avg_confidence >= 1.8:
            return "A"
        if avg_confidence >= 1.4:
            return "B"
        if avg_confidence >= 1.0:
            return "C"
        if avg_confidence >= 0.5:
            return "D"
        return "F"


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

class ProtocolError(Exception):
    """Raised when the client sends an unexpected or malformed message."""


# ---------------------------------------------------------------------------
# Session
# ---------------------------------------------------------------------------

class Session:
    """Manages one student session: statement delivery, audio capture, and scoring."""

    def __init__(
        self,
        transcriber: Transcriber,
        generator: StatementGenerator,
        evaluator: Evaluator,
        send: Send,
        data_dir: Path,
        statements_per_topic: int = 2,
    ) -> None:
        self._transcriber = transcriber
        self._generator = generator
        self._evaluator = evaluator
        self._send = send
        self._data_dir = data_dir
        self._statements_per_topic = statements_per_topic

        self._topics: list[str] = []
        self._topic_index = -1
        self._stmt_index = -1  # statement index within current topic
        self._current_topic_summary: TopicSummary | None = None
        self._current_statement: FlawedStatement | None = None
        self._summaries: list[TopicSummary] = []
        self._pending_evals: list[asyncio.Task[StatementResult]] = []

        self._audio = bytearray()
        self._listening = False  # True while the student can respond

    # ------------------------------------------------------------------
    # Public API called by main.py
    # ------------------------------------------------------------------

    async def open(self) -> None:
        """Send the initial config message so the client can configure itself."""
        await self._send(
            {
                "type": "config",
                "silence_timeout": SILENCE_TIMEOUT,
                "statements_per_topic": self._statements_per_topic,
            }
        )

    def add_audio(self, chunk: bytes) -> None:
        """Buffer incoming PCM audio while the listening window is open."""
        if self._listening:
            self._audio.extend(chunk)

    async def handle(self, message: dict) -> None:
        """Dispatch an incoming JSON control message from the client."""
        match message.get("type"):
            case "start":
                await self._start(message.get("topics"), message.get("count"))
            case "silence_timeout" if self._listening:
                await self._end_response(self._sample_count() - SILENCE_TIMEOUT * SAMPLE_RATE)
            case "silence_timeout":
                pass  # ignore if not currently listening
            case other:
                raise ProtocolError(f"Unknown message type: {other!r}")

    # ------------------------------------------------------------------
    # Internal – session flow
    # ------------------------------------------------------------------

    async def _start(self, topics: object, count: object) -> None:
        if self._topics:
            raise ProtocolError("Session already started.")
        if not isinstance(count, int) or isinstance(count, bool) or count < 1:
            raise ProtocolError("The number of topics must be a positive integer.")
        if not isinstance(topics, list) or not all(isinstance(t, str) for t in topics):
            raise ProtocolError("Topics must be a list of strings.")
        cleaned = list(dict.fromkeys(t.strip() for t in topics if t.strip()))
        if len(cleaned) < count:
            raise ProtocolError(f"Enter at least {count} distinct topics.")
        self._topics = random.sample(cleaned, count)
        intro = INTRO_TEMPLATE.format(
            count=count * self._statements_per_topic,
            s="s" if count * self._statements_per_topic != 1 else "",
        )
        await self._send({"type": "intro", "prompt": intro})

    async def advance(self) -> None:
        """Called by main.py after the TTS intro finishes (intro_done message)."""
        await self._next_topic()

    async def _next_topic(self) -> None:
        self._topic_index += 1
        if self._topic_index >= len(self._topics):
            await self._finish()
            return
        topic = self._topics[self._topic_index]
        self._stmt_index = -1
        self._current_topic_summary = TopicSummary(topic=topic)
        await self._send(
            {
                "type": "topic",
                "index": self._topic_index,
                "total": len(self._topics),
                "topic": topic,
            }
        )
        await self._next_statement()

    async def _next_statement(self) -> None:
        self._stmt_index += 1
        if self._stmt_index >= self._statements_per_topic:
            # All statements for this topic done – move to next topic
            assert self._current_topic_summary is not None
            self._summaries.append(self._current_topic_summary)
            await self._next_topic()
            return

        topic = self._topics[self._topic_index]
        await self._send({"type": "generating"})

        try:
            assert self._current_topic_summary is not None
            previous = [
                text
                for r in self._current_topic_summary.statements
                for text in (r.statement, r.correct_version)
            ]
            stmt = await self._generator.generate(topic, previous)
        except Exception:
            log.exception("Statement generation failed for topic %r", topic)
            await self._send({"type": "error", "message": "Failed to generate statement."})
            return

        self._current_statement = stmt
        self._audio.clear()
        await self._send(
            {
                "type": "statement",
                "topic": topic,
                "topic_index": self._topic_index,
                "topic_total": len(self._topics),
                "stmt_index": self._stmt_index,
                "stmt_total": self._statements_per_topic,
                "text": stmt.statement,
            }
        )
        # The client will start TTS; it sends "statement_spoken" when done.

    async def statement_spoken(self) -> None:
        """Open the student's response window after TTS has finished."""
        self._listening = True
        await self._send({"type": "listening", "silence_timeout": SILENCE_TIMEOUT})

    async def _end_response(self, cut: int) -> None:
        self._listening = False
        await self._send({"type": "response_end"})

        assert self._current_statement is not None
        audio = self._samples()[: max(0, cut)]
        seconds = len(audio) / SAMPLE_RATE

        transcript = ""
        if seconds >= MIN_ANSWER_SECONDS:
            topic = self._topics[self._topic_index]
            transcript = await asyncio.to_thread(
                self._transcriber.transcribe,
                audio,
                f"A student arguing against an incorrect statement about {topic}.",
            )

        stmt = self._current_statement
        result = StatementResult(
            topic=self._topics[self._topic_index],
            statement=stmt.statement,
            errors=stmt.errors,
            correct_version=stmt.correct_version,
            transcript=transcript,
        )
        task = asyncio.create_task(self._evaluate(result))
        self._pending_evals.append(task)

        assert self._current_topic_summary is not None
        self._current_topic_summary.statements.append(result)

        await self._next_statement()

    async def _evaluate(self, result: StatementResult) -> StatementResult:
        if not result.transcript:
            result.detected = False
            result.confidence_signal = 0
            result.explanation = "The student did not respond."
            result.grade = "F"
            return result
        try:
            ev: EvaluationResult = await self._evaluator.evaluate(
                result.topic, result.statement, result.errors, result.transcript
            )
        except Exception:
            log.exception("Evaluation failed for topic %r", result.topic)
            return result
        result.detected = ev.detected
        result.confidence_signal = ev.confidence_signal
        result.explanation = ev.explanation
        result.grade = confidence_to_grade(ev.confidence_signal)
        return result

    async def _finish(self) -> None:
        await self._send({"type": "scoring"})
        await asyncio.gather(*self._pending_evals)
        self._save()
        results = [
            {
                "topic": s.topic,
                "detected": s.detected_count,
                "total": s.total_count,
                "grade": s.overall_grade,
                "statements": [
                    {
                        "statement": r.statement,
                        "errors": r.errors,
                        "correct_version": r.correct_version,
                        "transcript": r.transcript,
                        "detected": r.detected,
                        "confidence_signal": r.confidence_signal,
                        "grade": r.grade,
                        "explanation": r.explanation,
                    }
                    for r in s.statements
                ],
            }
            for s in self._summaries
        ]
        await self._send({"type": "results", "results": results})

    def _save(self) -> None:
        directory = self._data_dir / "sessions"
        directory.mkdir(parents=True, exist_ok=True)
        path = directory / f"{datetime.now():%Y%m%d-%H%M%S}.json"
        path.write_text(
            json.dumps([asdict(s) for s in self._summaries], indent=2), encoding="utf-8"
        )

    # ------------------------------------------------------------------
    # Audio helpers
    # ------------------------------------------------------------------

    def _sample_count(self) -> int:
        return len(self._audio) // 2

    def _samples(self) -> np.ndarray:
        return np.frombuffer(self._audio, dtype=np.int16).astype(np.float32) / 32768
