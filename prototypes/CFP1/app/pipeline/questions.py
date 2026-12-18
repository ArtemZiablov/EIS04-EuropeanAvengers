"""LLM step: topic -> exactly 3 questions with a type, plus a short summary (one call)."""
from app import config, llm, prompts
from app.models import TopicContentResponse

MAX_TOKENS = 700


def build_material(texts: list[str]) -> str:
    """Join unit texts, truncated to fit num_ctx (~16k chars at 8192 tokens)."""
    limit = int(16000 * config.OLLAMA_NUM_CTX / 8192)
    return "\n\n".join(texts)[:limit]


def generate_topic_content(title: str, texts: list[str]) -> TopicContentResponse:
    resp = llm.chat_json(prompts.QUESTIONS_SYSTEM,
                         prompts.QUESTIONS_USER.format(title=title, material=build_material(texts)),
                         TopicContentResponse, max_tokens=MAX_TOKENS)
    if len(resp.questions) != 3:
        raise llm.LLMError(f"Expected 3 questions for '{title}', got {len(resp.questions)}")
    resp.summary = " ".join(resp.summary.split())
    return resp
