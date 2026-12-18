import type { Topic } from '../data/bank'
import { askedQuestions, type SessionRecord } from './session'

/** Same words as the CEP 2 feedback card. */
export type Verdict = 'solid' | 'shaky' | 'not-yet'

export const VERDICT_LABEL: Record<Verdict, string> = { solid: 'Solid', shaky: 'Shaky', 'not-yet': 'Not yet' }

const POINTS: Record<Verdict, number> = { solid: 2, shaky: 1, 'not-yet': 0 }

export type TopicResult = {
  topicId: string
  title: string
  question: string
  verdict: Verdict
  /** What a strong answer covers — only on topics that were not solid. */
  goodAnswer?: string
}

export type Results = {
  items: TopicResult[]
  counts: Record<Verdict, number>
  /** 0–100, or null when nothing was rated. */
  scorePct: number | null
  message: string
}

/**
 * One verdict per topic whose main question was rated, in the order asked. A strong main
 * answer is solid, a weak one shaky; after a blank, a follow-up that got anywhere lifts it to
 * shaky. Unrated main questions are left out — the participant should not see a guess.
 */
export function topicResults(topics: Topic[], session: SessionRecord): TopicResult[] {
  const byId = new Map(topics.map((t) => [t.id, t]))
  const asked = askedQuestions(session.events)
  const items: TopicResult[] = []

  for (const main of asked.filter((a) => a.followUp === null)) {
    const topic = byId.get(main.topicId)
    if (!topic || !main.rating) continue
    const followUps = asked.filter((a) => a.topicId === topic.id && a.followUp !== null)
    const verdict: Verdict =
      main.rating === 'strong'
        ? 'solid'
        : main.rating === 'weak' || followUps.some((a) => a.rating === 'strong' || a.rating === 'weak')
          ? 'shaky'
          : 'not-yet'
    items.push({
      topicId: topic.id,
      title: topic.title,
      question: topic.question,
      verdict,
      ...(verdict === 'solid' ? {} : { goodAnswer: topic.listenFor }),
    })
  }
  return items
}

export function sessionResults(topics: Topic[], session: SessionRecord): Results {
  const items = topicResults(topics, session)
  const counts: Record<Verdict, number> = { solid: 0, shaky: 0, 'not-yet': 0 }
  for (const item of items) counts[item.verdict]++
  const points = items.reduce((sum, item) => sum + POINTS[item.verdict], 0)
  const scorePct = items.length ? Math.round((points / (items.length * POINTS.solid)) * 100) : null
  const message =
    scorePct === null
      ? 'No results for this session.'
      : scorePct >= 75
        ? 'Well prepared.'
        : scorePct >= 40
          ? 'Getting there — review the topics below.'
          : 'Needs more work — start with the topics below.'
  return { items, counts, scorePct, message }
}
