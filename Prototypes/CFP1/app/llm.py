"""Ollama client: structured JSON output with validation and one retry."""
import json
import logging
from typing import TypeVar

import httpx
from pydantic import BaseModel, ValidationError

from app import config

log = logging.getLogger("llm")
T = TypeVar("T", bound=BaseModel)


class LLMError(RuntimeError):
    """Readable error for failed model calls."""


def _post(payload: dict) -> str:
    try:
        r = httpx.post(f"{config.OLLAMA_URL}/api/chat", json=payload, timeout=config.OLLAMA_TIMEOUT)
    except httpx.ConnectError as e:
        raise LLMError(f"Cannot reach Ollama at {config.OLLAMA_URL}. Is `ollama serve` running?") from e
    except httpx.TimeoutException as e:
        raise LLMError("Ollama request timed out.") from e
    if r.status_code != 200 and "think" in payload:
        # Older Ollama versions reject the `think` flag: retry without it.
        payload = {k: v for k, v in payload.items() if k != "think"}
        r = httpx.post(f"{config.OLLAMA_URL}/api/chat", json=payload, timeout=config.OLLAMA_TIMEOUT)
    if r.status_code != 200:
        raise LLMError(f"Ollama returned HTTP {r.status_code}: {r.text[:300]}")
    body = r.json()
    log.info("LLM done: total=%.1fs prompt_tokens=%s output_tokens=%s",
             body.get("total_duration", 0) / 1e9, body.get("prompt_eval_count"), body.get("eval_count"))
    return body["message"]["content"]


def chat_json(system: str, user: str, schema: type[T], max_tokens: int | None = None) -> T:
    """Call the model with a JSON schema and return a validated `schema` instance."""
    payload = {
        "model": config.OLLAMA_MODEL,
        "messages": [{"role": "system", "content": system}, {"role": "user", "content": user}],
        "format": schema.model_json_schema(),
        "stream": False,
        "think": False,
        "keep_alive": config.OLLAMA_KEEP_ALIVE,
        "options": {"temperature": config.OLLAMA_TEMPERATURE, "num_ctx": config.OLLAMA_NUM_CTX},
    }
    if max_tokens:
        payload["options"]["num_predict"] = max_tokens
    log.info("LLM call: model=%s prompt_chars=%d", config.OLLAMA_MODEL, len(system) + len(user))
    last_err: Exception | None = None
    for _ in range(2):
        content = _post(payload)
        try:
            return schema.model_validate(json.loads(content))
        except (json.JSONDecodeError, ValidationError) as e:
            last_err = e
            log.warning("Invalid model output, retrying: %s", e)
    raise LLMError(f"Model returned invalid JSON twice: {last_err}")


def check_available() -> None:
    """Raise LLMError with a readable message if Ollama or the model is missing."""
    try:
        r = httpx.get(f"{config.OLLAMA_URL}/api/tags", timeout=10)
        r.raise_for_status()
    except httpx.HTTPError as e:
        raise LLMError(f"Cannot reach Ollama at {config.OLLAMA_URL}. Is `ollama serve` running?") from e
    names = [m.get("name", "") for m in r.json().get("models", [])]
    wanted = config.OLLAMA_MODEL
    if not any(n == wanted or n.split(":")[0] == wanted or n == f"{wanted}:latest" for n in names):
        raise LLMError(f"Model '{wanted}' is not installed. Run `ollama pull {wanted}`.")


def warm_up() -> None:
    """Load the model into memory so load time is not billed to the first pipeline step."""
    try:
        httpx.post(f"{config.OLLAMA_URL}/api/generate",
                   json={"model": config.OLLAMA_MODEL, "keep_alive": config.OLLAMA_KEEP_ALIVE},
                   timeout=config.OLLAMA_TIMEOUT)
    except httpx.HTTPError as e:
        raise LLMError(f"Could not load model '{config.OLLAMA_MODEL}': {e}") from e
