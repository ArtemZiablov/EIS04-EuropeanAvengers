import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { fieldById } from '../data/bank'
import { CLOSING_LINE, TEST_LINE } from '../data/lines'
import { useChannel, type StudentState, type ToStudent, type ToWizard } from '../lib/channel'
import type { LineKind, NewEvent, Rating, SessionConfig, SessionRecord } from '../lib/session'
import { sessionResults } from '../lib/results'
import { load, save } from '../lib/storage'
import ConsoleScreen from './ConsoleScreen'
import ReviewScreen from './ReviewScreen'
import SetupScreen, { type Prefs } from './SetupScreen'

const SESSIONS_KEY = 'cep1-sessions'
const CURRENT_KEY = 'cep1-current'
const PREFS_KEY = 'cep1-prefs'

const DEFAULT_PREFS: Prefs = { voiceURI: null, rate: 1, showCaptions: false, blankPolicy: 'probe' }

/** The student window counts as gone after this long without a presence message. */
const PRESENCE_TIMEOUT = 5000

export default function WizardApp() {
  // Everything is in localStorage, so reloading the wizard mid-session loses nothing.
  const [sessions, setSessions] = useState<SessionRecord[]>(() => load(SESSIONS_KEY, []))
  const [currentId, setCurrentId] = useState<string | null>(() => load(CURRENT_KEY, null))
  const [prefs, setPrefs] = useState<Prefs>(() => ({ ...DEFAULT_PREFS, ...load(PREFS_KEY, {}) }))
  const [presence, setPresence] = useState<{ at: number; ready: boolean } | null>(null)
  const [speakingLine, setSpeakingLine] = useState<string | null>(null)
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => save(SESSIONS_KEY, sessions), [sessions])
  useEffect(() => save(CURRENT_KEY, currentId), [currentId])
  useEffect(() => save(PREFS_KEY, prefs), [prefs])

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [])

  const current = sessions.find((s) => s.id === currentId) ?? null
  const field = fieldById(current?.fieldId)

  const update = useCallback((id: string, change: (session: SessionRecord) => SessionRecord) => {
    setSessions((list) => list.map((s) => (s.id === id ? change(s) : s)))
  }, [])

  const append = useCallback(
    (id: string, event: NewEvent) =>
      update(id, (s) => ({ ...s, events: [...s.events, { ...event, t: Date.now() - s.startedAt }] })),
    [update],
  )

  const studentState = useMemo<StudentState>(() => {
    if (!current) {
      return {
        sessionId: null,
        screen: 'waiting',
        fieldName: '',
        sessionNumber: 1,
        showCaptions: false,
        results: null,
      }
    }
    const done = current.endedAt !== null && current.questionnaire !== null
    return {
      sessionId: current.id,
      screen: !current.endedAt ? 'exam' : done ? 'results' : 'questionnaire',
      fieldName: field?.name ?? '',
      sessionNumber: current.sessionNumber,
      showCaptions: current.showCaptions,
      results: done && field ? sessionResults(field.sets[current.setIndex], current) : null,
    }
  }, [current, field])

  const stateRef = useRef(studentState)
  stateRef.current = studentState
  const currentRef = useRef(current)
  currentRef.current = current

  const post = useChannel<ToWizard, ToStudent>((message) => {
    switch (message.type) {
      case 'presence':
        setPresence({ at: Date.now(), ready: message.ready })
        // Answering every heartbeat keeps a freshly opened or reloaded window in sync.
        post({ type: 'state', state: stateRef.current })
        break
      case 'speech': {
        const { lineId, phase } = message
        setSpeakingLine((line) => (phase === 'start' ? lineId : line === lineId ? null : line))
        const session = currentRef.current
        if (session && session.events.some((e) => e.type === 'say' && e.lineId === lineId)) {
          append(session.id, { type: phase === 'start' ? 'speech-start' : 'speech-end', lineId })
        }
        break
      }
      case 'questionnaire':
        update(message.sessionId, (s) => (s.questionnaire ? s : { ...s, questionnaire: message.answers }))
        break
    }
  })

  useEffect(() => post({ type: 'state', state: studentState }), [post, studentState])

  const connected = presence !== null && now - presence.at < PRESENCE_TIMEOUT
  const student = { connected, ready: connected && presence!.ready }

  function startSession(config: SessionConfig) {
    const session: SessionRecord = {
      ...config,
      id: crypto.randomUUID(),
      startedAt: Date.now(),
      endedAt: null,
      events: [],
      questionnaire: null,
    }
    setSessions((list) => [...list, session])
    setCurrentId(session.id)
  }

  function say(text: string, kind: LineKind, extra: { topicId?: string; followUp?: number } = {}) {
    if (!current) return
    const lineId = crypto.randomUUID()
    append(current.id, { type: 'say', lineId, kind, text, ...extra })
    post({ type: 'say', lineId, text, voiceURI: current.voiceURI, rate: current.rate })
  }

  function rate(topicId: string, followUp: number | null, rating: Rating) {
    if (current) append(current.id, { type: 'rate', topicId, followUp, rating })
  }

  function note(text: string) {
    if (current) append(current.id, { type: 'note', text })
  }

  function endSession() {
    if (!current) return
    say(CLOSING_LINE, 'closing')
    append(current.id, { type: 'end' })
    update(current.id, (s) => ({ ...s, endedAt: Date.now() }))
  }

  function testVoice(voiceURI: string | null, rate: number) {
    post({ type: 'say', lineId: 'test', text: TEST_LINE, voiceURI, rate })
  }

  if (current && field && !current.endedAt) {
    return (
      <ConsoleScreen
        session={current}
        field={field}
        student={student}
        speaking={speakingLine !== null}
        now={now}
        onSay={say}
        onStop={() => post({ type: 'stop' })}
        onRate={rate}
        onNote={note}
        onEnd={endSession}
      />
    )
  }

  if (current && field) {
    return <ReviewScreen session={current} field={field} onDone={() => setCurrentId(null)} />
  }

  return (
    <SetupScreen
      sessions={sessions}
      prefs={prefs}
      student={student}
      onPrefs={setPrefs}
      onTestVoice={testVoice}
      onStart={startSession}
      onDelete={(id) => setSessions((list) => list.filter((s) => s.id !== id))}
    />
  )
}
