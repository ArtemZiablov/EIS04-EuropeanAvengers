"""LLM step: topic summaries -> validated links; scope computed in code."""
import itertools
import logging
import re
from dataclasses import dataclass

from app import config, llm, prompts
from app.models import LinksResponse

log = logging.getLogger("links")
MAX_LINKS_PER_TOPIC = 4


@dataclass
class TopicInfo:
    id: int
    chapter_id: int
    chapter_title: str
    title: str
    summary: str


@dataclass
class Link:
    source: int
    target: int
    reason: str
    scope: str


def render(topics: list[TopicInfo]) -> str:
    return "\n".join(f"T{t.id} [{t.chapter_title}] {t.title}: {t.summary}" for t in topics)


def validate(resp: LinksResponse, topics: list[TopicInfo], existing: list[Link] | None = None) -> list[Link]:
    """Drop invented ids, self-links, duplicates (A-B == B-A) and links over the per-topic cap."""
    by_id = {t.id: t for t in topics}
    links = list(existing or [])
    seen = {frozenset((l.source, l.target)) for l in links}
    count: dict[int, int] = {}
    for l in links:
        count[l.source] = count.get(l.source, 0) + 1
        count[l.target] = count.get(l.target, 0) + 1
    new: list[Link] = []
    for raw in resp.links:
        m_s, m_t = re.fullmatch(r"T(\d+)", raw.source.strip()), re.fullmatch(r"T(\d+)", raw.target.strip())
        if not (m_s and m_t):
            continue
        s, t = int(m_s.group(1)), int(m_t.group(1))
        if s == t or s not in by_id or t not in by_id or frozenset((s, t)) in seen:
            continue
        if count.get(s, 0) >= MAX_LINKS_PER_TOPIC or count.get(t, 0) >= MAX_LINKS_PER_TOPIC:
            continue
        seen.add(frozenset((s, t)))
        count[s] = count.get(s, 0) + 1
        count[t] = count.get(t, 0) + 1
        scope = "within" if by_id[s].chapter_id == by_id[t].chapter_id else "cross"
        new.append(Link(s, t, raw.reason.strip(), scope))
    return new


def _ask(topics: list[TopicInfo]) -> LinksResponse:
    return llm.chat_json(prompts.LINKS_SYSTEM.format(max_links=MAX_LINKS_PER_TOPIC),
                         prompts.LINKS_USER.format(topics=render(topics)), LinksResponse, max_tokens=1000)


def propose_links(topics: list[TopicInfo], existing: list[Link] | None = None) -> list[Link]:
    """Return only NEW links; `existing` ones are used for dedupe and the per-topic cap."""
    existing = existing or []
    if len(topics) < 2:
        return []
    budget = int(12000 * config.OLLAMA_NUM_CTX / 8192)
    if len(render(topics)) <= budget:
        return validate(_ask(topics), topics, existing)
    # Too large for one context: one pass per chapter pair, plus one within each chapter.
    chapters: dict[int, list[TopicInfo]] = {}
    for t in topics:
        chapters.setdefault(t.chapter_id, []).append(t)
    batches = [ts for ts in chapters.values()]
    batches += [a + b for a, b in itertools.combinations(chapters.values(), 2)]
    links: list[Link] = []
    for batch in batches:
        if len(batch) < 2:
            continue
        try:
            links += validate(_ask(batch), batch, existing + links)
        except llm.LLMError as e:
            log.warning("link batch failed: %s", e)
    return links
