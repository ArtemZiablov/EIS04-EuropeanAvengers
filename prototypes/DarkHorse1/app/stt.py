from dataclasses import dataclass

import numpy as np
from faster_whisper import WhisperModel

# Whisper expects 16 kHz mono PCM float32 audio.
SAMPLE_RATE = 16_000


@dataclass(frozen=True)
class Word:
    """A single recognised word with its start timestamp (seconds)."""

    text: str
    start: float


class Transcriber:
    """Thin wrapper around faster-whisper for transcription and word timing."""

    def __init__(self, model: str, device: str, compute_type: str) -> None:
        self._model = WhisperModel(model, device=device, compute_type=compute_type)

    def transcribe(self, audio: np.ndarray, prompt: str | None = None) -> str:
        """Return the full transcript of *audio* as a plain string."""
        segments, _ = self._model.transcribe(
            audio, language="en", vad_filter=True, initial_prompt=prompt
        )
        return " ".join(segment.text.strip() for segment in segments)

    def words(self, audio: np.ndarray) -> list[Word]:
        """Return word-level timestamps for the tail of *audio* (used for stop-phrase detection)."""
        segments, _ = self._model.transcribe(
            audio,
            language="en",
            beam_size=1,
            word_timestamps=True,
            condition_on_previous_text=False,
        )
        return [Word(word.word, word.start) for segment in segments for word in segment.words]
