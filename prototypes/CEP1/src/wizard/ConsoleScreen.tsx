import { useEffect, useState } from 'react'
import { DIFFICULTY_LABEL, type Field, type Topic } from '../data/bank'
import { CANNED_LINES, NEXT_PREFIX, REPEAT_PREFIX, introLine } from '../data/lines'
import {
  FOLLOW_UP_CAP,
  MAIN_QUESTIONS,
  MODE_LABEL,
  RATING_LABEL,
  askedQuestions,
  followUpsUsed,
  suggestNext,
  type LineKind,
  type LogEvent,
  type Rating,
  type SessionRecord,
} from '../lib/session'
import StudentStatus, { type StudentLink } from './StudentStatus'

type Props = {
  session: SessionRecord
  field: Field
  student: StudentLink
  speaking: boolean
  now: number
  onSay: (text: string, kind: LineKind, extra?: { topicId?: string; followUp?: number }) => void
  onStop: () => void
  onRate: (topicId: string, followUp: number | null, rating: Rating) => void
  onNote: (text: string) => void
  onEnd: () => void
}

const RATING_KEYS: [string, Rating][] = [
  ['1', 'strong'],
  ['2', 'weak'],
  ['3', 'blank'],
]

function clock(ms: number) {
  const seconds = Math.max(0, Math.floor(ms / 1000))
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}

export default function ConsoleScreen({
  session,
  field,
  student,
  speaking,
  now,
  onSay,
  onStop,
  onRate,
  onNote,
  onEnd,
}: Props) {
  const [custom, setCustom] = useState('')
  const [note, setNote] = useState('')

  const adaptive = session.mode === 'B'
  const topics = field.sets[session.setIndex]
  const byId = new Map(topics.map((t) => [t.id, t]))
  const asked = askedQuestions(session.events)
  const askedIds = new Set(asked.map((a) => a.topicId))
  const last = asked[asked.length - 1] ?? null
  const lastTopic = last ? byId.get(last.topicId) : undefined
  const suggestion = suggestNext(topics, session)
  const mainsAsked = asked.filter((a) => a.followUp === null).length
  const unratedMains = asked.filter((a) => a.followUp === null && !a.rating).length
  const firstLine = session.events.find((e) => e.type === 'say')
  const elapsed = firstLine ? now - session.startedAt - firstLine.t : 0

  const lastText =
    last && lastTopic ? (last.followUp === null ? lastTopic.question : lastTopic.followUps[last.followUp]) : null
  const nextFollowUp = lastTopic ? followUpsUsed(asked, lastTopic.id) : FOLLOW_UP_CAP

  function askTopic(topic: Topic) {
    onSay((mainsAsked > 0 ? NEXT_PREFIX : '') + topic.question, 'main', { topicId: topic.id })
  }

  function askFollowUp(topic: Topic, index: number) {
    onSay(topic.followUps[index], 'follow-up', { topicId: topic.id, followUp: index })
  }

  function repeat() {
    if (last && lastText) onSay(REPEAT_PREFIX + lastText, 'repeat', { topicId: last.topicId })
  }

  function rateLast(rating: Rating) {
    if (last) onRate(last.topicId, last.followUp, rating)
  }

  function runSuggestion() {
    if (suggestion.kind === 'intro') onSay(introLine(field.name), 'intro')
    else if (suggestion.kind === 'topic') askTopic(suggestion.topic)
    else if (suggestion.kind === 'follow-up') askFollowUp(suggestion.topic, suggestion.index)
  }

  // Re-bound every render so the handlers always see the current session.
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const target = event.target as HTMLElement
      if (target.closest('input, textarea, select')) {
        if (event.key === 'Escape') target.blur()
        return
      }
      if (event.metaKey || event.ctrlKey || event.altKey) return
      const key = event.key.toLowerCase()
      const rating = RATING_KEYS.find(([k]) => k === key)
      const canned = CANNED_LINES.find((line) => line.key === key)

      if (key === 'enter' || key === 'n') runSuggestion()
      else if (rating) rateLast(rating[1])
      else if (key === 'f' && adaptive && lastTopic && nextFollowUp < FOLLOW_UP_CAP) askFollowUp(lastTopic, nextFollowUp)
      else if (key === 'r') repeat()
      else if (key === 'escape') onStop()
      else if (canned) onSay(canned.text, 'canned')
      else return
      event.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <span className="brand-dot" aria-hidden="true" />
          {session.participant} · Session {session.mode}
        </div>
        <span className="chip">{MODE_LABEL[session.mode]}</span>
        <span className="chip">
          {field.name} · set {session.setIndex + 1}
        </span>
        <div className="topbar-meta">
          <StudentStatus student={student} />
          <span className="chip mono">
            Q {mainsAsked}/{MAIN_QUESTIONS} · {clock(elapsed)}
          </span>
          <button
            type="button"
            className="danger-btn"
            onClick={() => {
              const unrated = unratedMains
                ? `\n\n${unratedMains} main ${unratedMains === 1 ? 'answer is' : 'answers are'} not rated and will be left out of the participant's results.`
                : ''
              if (
                (suggestion.kind === 'done' && !unrated) ||
                window.confirm(`End the session now? The examiner says the closing line.${unrated}`)
              ) {
                onEnd()
              }
            }}
          >
            End session
          </button>
        </div>
      </header>

      <main className="console">
        <div className="console-col">
          <section className="panel now">
            <div className="panel-head">
              <span className="panel-label">Now</span>
              {lastTopic && (
                <span className="now-where">
                  {lastTopic.title} · {last!.followUp === null ? 'main question' : `follow-up ${last!.followUp + 1} of ${FOLLOW_UP_CAP}`}
                </span>
              )}
              <span className={`speak-state ${speaking ? 'on' : ''}`}>{speaking ? 'Speaking' : 'Silent'}</span>
              <button type="button" className="ghost-btn small" onClick={onStop} disabled={!speaking}>
                Stop <kbd>Esc</kbd>
              </button>
              <button type="button" className="ghost-btn small" onClick={repeat} disabled={!lastText}>
                Repeat <kbd>R</kbd>
              </button>
            </div>

            {lastTopic ? (
              <>
                <p className="now-text">{lastText}</p>
                <p className="listen-for">
                  <span className="mini-label">Listen for</span>
                  {lastTopic.listenFor}
                </p>
                <div className="rating-row">
                  {RATING_KEYS.map(([key, rating]) => (
                    <button
                      key={rating}
                      type="button"
                      className={`rating-btn rating-${rating}`}
                      aria-pressed={last!.rating === rating}
                      onClick={() => rateLast(rating)}
                    >
                      {RATING_LABEL[rating]} <kbd>{key}</kbd>
                    </button>
                  ))}
                </div>
                {!adaptive && (
                  <p className="setup-hint">Ratings are only logged here — session A keeps to the list.</p>
                )}
              </>
            ) : (
              <p className="now-empty">Nothing asked yet.</p>
            )}
          </section>

          <section className={`panel next next-${suggestion.kind}`}>
            <div className="panel-head">
              <span className="panel-label">Next</span>
              <span className="next-reason">{suggestion.reason}</span>
            </div>
            {(suggestion.kind === 'intro' || suggestion.kind === 'topic' || suggestion.kind === 'follow-up') && (
              <button type="button" className="next-btn" onClick={runSuggestion}>
                <span className="next-what">
                  {suggestion.kind === 'intro'
                    ? 'Introduction'
                    : suggestion.kind === 'topic'
                      ? `${suggestion.topic.title} · ${DIFFICULTY_LABEL[suggestion.topic.difficulty]}`
                      : `Follow-up ${suggestion.index + 1} · ${suggestion.topic.title}`}
                </span>
                <span className="next-text">
                  {suggestion.kind === 'intro'
                    ? introLine(field.name)
                    : suggestion.kind === 'topic'
                      ? suggestion.topic.question
                      : suggestion.topic.followUps[suggestion.index]}
                </span>
                <kbd>Enter</kbd>
              </button>
            )}
          </section>

          <section className="panel">
            <div className="panel-head">
              <span className="panel-label">Lines</span>
            </div>
            <div className="canned">
              {CANNED_LINES.map((line) => (
                <button key={line.key} type="button" className="ghost-btn small" onClick={() => onSay(line.text, 'canned')}>
                  {line.text} <kbd>{line.key.toUpperCase()}</kbd>
                </button>
              ))}
            </div>
            <form
              className="inline-form"
              onSubmit={(event) => {
                event.preventDefault()
                if (!custom.trim()) return
                onSay(custom.trim(), 'custom')
                setCustom('')
              }}
            >
              <input
                className="input"
                placeholder="Type any line for the examiner to say — Enter speaks it"
                value={custom}
                onChange={(event) => setCustom(event.target.value)}
              />
              <button type="submit" className="ghost-btn" disabled={!custom.trim()}>
                Say
              </button>
            </form>
            <form
              className="inline-form"
              onSubmit={(event) => {
                event.preventDefault()
                if (!note.trim()) return
                onNote(note.trim())
                setNote('')
              }}
            >
              <input
                className="input"
                placeholder="Observation for the log (not spoken) — e.g. long pause, sighs, laughs"
                value={note}
                onChange={(event) => setNote(event.target.value)}
              />
              <button type="submit" className="ghost-btn" disabled={!note.trim()}>
                Note
              </button>
            </form>
          </section>
        </div>

        <div className="console-col">
          <section className="panel">
            <div className="panel-head">
              <span className="panel-label">Topics · set {session.setIndex + 1}</span>
              {adaptive && <span className="next-reason">Max {FOLLOW_UP_CAP} follow-ups per topic</span>}
            </div>
            <ol className="topics">
              {topics.map((topic) => {
                const ratings = asked.filter((a) => a.topicId === topic.id)
                const isCurrent = lastTopic?.id === topic.id
                const isNext = suggestion.kind === 'topic' && suggestion.topic.id === topic.id
                const used = followUpsUsed(asked, topic.id)
                return (
                  <li key={topic.id} className={`topic ${isCurrent ? 'current' : ''} ${isNext ? 'suggested' : ''}`}>
                    <div className="topic-row">
                      <span className="topic-title">{topic.title}</span>
                      <span className={`diff diff-${topic.difficulty}`}>{DIFFICULTY_LABEL[topic.difficulty]}</span>
                      <span className="badges">
                        {ratings.map((a, i) => (
                          <span
                            key={i}
                            className={`badge ${a.rating ? `rating-${a.rating}` : ''}`}
                            title={`${a.followUp === null ? 'Main' : `Follow-up ${a.followUp + 1}`}: ${a.rating ? RATING_LABEL[a.rating] : 'not rated'}`}
                          >
                            {a.rating ? RATING_LABEL[a.rating][0] : '·'}
                          </span>
                        ))}
                      </span>
                      <button
                        type="button"
                        className="ghost-btn small"
                        onClick={() => askTopic(topic)}
                        disabled={askedIds.has(topic.id)}
                      >
                        {askedIds.has(topic.id) ? 'Asked' : 'Ask'}
                      </button>
                    </div>
                    {adaptive && isCurrent && (
                      <div className="follow-ups">
                        {topic.followUps.map((text, i) => (
                          <button
                            key={i}
                            type="button"
                            className="follow-up"
                            onClick={() => askFollowUp(topic, i)}
                            disabled={i !== used}
                          >
                            <span className="mini-label">
                              Follow-up {i + 1}
                              {i < used ? ' · asked' : i === used ? ' · F' : ''}
                            </span>
                            {text}
                          </button>
                        ))}
                      </div>
                    )}
                  </li>
                )
              })}
            </ol>
          </section>

          <section className="panel">
            <div className="panel-head">
              <span className="panel-label">Log</span>
            </div>
            <ol className="log">
              {[...session.events]
                .reverse()
                .filter((e) => e.type !== 'speech-start' && e.type !== 'speech-end')
                .map((event, i) => (
                  <li key={i} className={`log-${event.type}`}>
                    <span className="log-t">{clock(event.t - (firstLine?.t ?? 0))}</span>
                    <span>{describe(event, byId)}</span>
                  </li>
                ))}
            </ol>
          </section>
        </div>
      </main>
    </div>
  )
}

function describe(event: LogEvent, byId: Map<string, Topic>): string {
  switch (event.type) {
    case 'say':
      return `${event.kind} — ${event.text}`
    case 'rate': {
      const where = event.followUp === null ? 'main' : `follow-up ${event.followUp + 1}`
      return `rated ${RATING_LABEL[event.rating]} — ${byId.get(event.topicId)?.title ?? event.topicId}, ${where}`
    }
    case 'note':
      return `note — ${event.text}`
    case 'end':
      return 'session ended'
    default:
      return event.type
  }
}
