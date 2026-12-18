import type { Topic } from '../data/bank'
import type { Answers } from '../questionnaire'

export type Mode = 'A' | 'B'
export type Rating = 'strong' | 'weak' | 'blank'
/** What session B does after a blank answer. The setup in the brief probes it like a weak one. */
export type BlankPolicy = 'probe' | 'easier'
export type LineKind = 'intro' | 'main' | 'follow-up' | 'repeat' | 'canned' | 'custom' | 'closing'

export const FOLLOW_UP_CAP = 2
/** Main questions per session, in both modes. Follow-ups do not count towards it. */
export const MAIN_QUESTIONS = 4

export const MODE_LABEL: Record<Mode, string> = { A: 'A · fixed list', B: 'B · adaptive' }
export const RATING_LABEL: Record<Rating, string> = { strong: 'Strong', weak: 'Weak', blank: 'Blank' }

/** `t` is milliseconds since the session record was created. */
export type LogEvent =
  | {
      t: number
      type: 'say'
      lineId: string
      kind: LineKind
      text: string
      topicId?: string
      followUp?: number
    }
  | { t: number; type: 'speech-start' | 'speech-end'; lineId: string }
  | { t: number; type: 'rate'; topicId: string; followUp: number | null; rating: Rating }
  | { t: number; type: 'note'; text: string }
  | { t: number; type: 'end' }

type WithoutT<T> = T extends unknown ? Omit<T, 't'> : never
export type NewEvent = WithoutT<LogEvent>

export type SessionConfig = {
  participant: string
  fieldId: string
  mode: Mode
  setIndex: 0 | 1
  sessionNumber: 1 | 2
  firstTimer: boolean
  blankPolicy: BlankPolicy
  showCaptions: boolean
  voiceURI: string | null
  rate: number
}

export type SessionRecord = SessionConfig & {
  id: string
  startedAt: number
  endedAt: number | null
  events: LogEvent[]
  questionnaire: Answers | null
}

/** One question put to the student — a main question or a follow-up — and how it was rated. */
export type Asked = {
  topicId: string
  /** null for the main question, otherwise the follow-up index. */
  followUp: number | null
  rating: Rating | null
}

export function askedQuestions(events: LogEvent[]): Asked[] {
  const asked: Asked[] = []
  for (const event of events) {
    if (event.type === 'say' && event.topicId && (event.kind === 'main' || event.kind === 'follow-up')) {
      asked.push({
        topicId: event.topicId,
        followUp: event.kind === 'follow-up' ? (event.followUp ?? 0) : null,
        rating: null,
      })
    } else if (event.type === 'rate') {
      // A re-rating replaces the earlier one.
      for (let i = asked.length - 1; i >= 0; i--) {
        if (asked[i].topicId === event.topicId && asked[i].followUp === event.followUp) {
          asked[i].rating = event.rating
          break
        }
      }
    }
  }
  return asked
}

export function followUpsUsed(asked: Asked[], topicId: string) {
  return asked.filter((a) => a.topicId === topicId && a.followUp !== null).length
}

export type Suggestion =
  | { kind: 'intro'; reason: string }
  | { kind: 'topic'; topic: Topic; reason: string }
  | { kind: 'follow-up'; topic: Topic; index: number; reason: string }
  | { kind: 'rate'; reason: string }
  | { kind: 'done'; reason: string }

/** The wizard's next move under the session's rules. The wizard can always override it. */
export function suggestNext(topics: Topic[], session: SessionRecord): Suggestion {
  const suggestion = suggestWithinSet(topics, session)
  const mains = askedQuestions(session.events).filter((a) => a.followUp === null).length
  if (suggestion.kind === 'topic' && mains >= MAIN_QUESTIONS) {
    return { kind: 'done', reason: `${MAIN_QUESTIONS} main questions asked. End the session.` }
  }
  return suggestion
}

function suggestWithinSet(topics: Topic[], session: SessionRecord): Suggestion {
  if (!session.events.some((e) => e.type === 'say' && e.kind === 'intro')) {
    return { kind: 'intro', reason: 'Start with the introduction.' }
  }

  const asked = askedQuestions(session.events)
  const askedIds = new Set(asked.map((a) => a.topicId))
  const remaining = topics.filter((t) => !askedIds.has(t.id))
  const byId = new Map(topics.map((t) => [t.id, t]))
  const done: Suggestion = { kind: 'done', reason: 'Every topic has been asked. End the session.' }
  const listNext = (reason: string): Suggestion =>
    remaining[0] ? { kind: 'topic', topic: remaining[0], reason } : done

  if (session.mode === 'A') {
    const next = remaining[0]
    return next
      ? {
          kind: 'topic',
          topic: next,
          reason: `Fixed list · question ${topics.indexOf(next) + 1} of ${MAIN_QUESTIONS}`,
        }
      : done
  }

  const last = asked[asked.length - 1]
  if (!last) return listNext('Opening question.')
  if (!last.rating) return { kind: 'rate', reason: 'Rate the answer to get the next step.' }

  const current = byId.get(last.topicId)!
  const used = followUpsUsed(asked, current.id)

  if (last.rating === 'strong') {
    const related = current.related.map((id) => byId.get(id)).find((t) => t && !askedIds.has(t.id))
    return related
      ? { kind: 'topic', topic: related, reason: 'Strong answer → related topic.' }
      : listNext('Strong answer → no related topic left, next on the list.')
  }

  const probe = last.rating === 'weak' || session.blankPolicy === 'probe'
  if (probe && used < FOLLOW_UP_CAP) {
    return {
      kind: 'follow-up',
      topic: current,
      index: used,
      reason: `${RATING_LABEL[last.rating]} answer → follow-up ${used + 1} of ${FOLLOW_UP_CAP}.`,
    }
  }

  if (last.rating === 'blank' && session.blankPolicy === 'easier') {
    const easy = remaining.filter((t) => t.difficulty === 'easy')
    const easier = easy.find((t) => current.related.includes(t.id)) ?? easy[0]
    return easier
      ? { kind: 'topic', topic: easier, reason: 'Blank answer → no probing, easier question.' }
      : listNext('Blank answer → no easier topic left, next on the list.')
  }

  return listNext('Follow-up cap reached → next on the list.')
}

export function summarize(session: SessionRecord) {
  const asked = askedQuestions(session.events)
  const count = (rating: Rating) => asked.filter((a) => a.rating === rating).length
  const firstLine = session.events.find((e) => e.type === 'say')
  const end = session.events.find((e) => e.type === 'end')
  return {
    duration_s: firstLine && end ? Math.round((end.t - firstLine.t) / 1000) : null,
    main_questions: asked.filter((a) => a.followUp === null).length,
    follow_ups: asked.filter((a) => a.followUp !== null).length,
    strong: count('strong'),
    weak: count('weak'),
    blank: count('blank'),
    unrated: asked.filter((a) => a.rating === null).length,
    // "Gaps exposed": every question that did not get a strong answer.
    gaps: count('weak') + count('blank'),
    // Follow-ups put to a student who had just gone blank — the frustration case.
    probed_after_blank: asked.filter(
      (a, i) => a.followUp !== null && i > 0 && asked[i - 1].rating === 'blank',
    ).length,
    custom_lines: session.events.filter((e) => e.type === 'say' && e.kind === 'custom').length,
  }
}
